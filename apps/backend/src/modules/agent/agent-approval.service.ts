import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Agent, AgentApprovalStatus } from '../../entities/agent.entity';
import { User } from '../../entities/user.entity';
import { AuditLog } from '../../entities/audit-log.entity';
import { UserRole } from '../../common/enums/user-role.enum';
import { NotificationService } from '../notification/notification.service';
import { NotificationType } from '../../entities/notification.entity';
import { SmsService } from '../sms/sms.service';

@Injectable()
export class AgentApprovalService {
  constructor(
    @InjectRepository(Agent)
    private readonly agentRepository: Repository<Agent>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(AuditLog)
    private readonly auditLogRepository: Repository<AuditLog>,
    private readonly notificationService: NotificationService,
    private readonly smsService: SmsService,
  ) {}

  async approveAgent(agentId: string, adminId: string, adminRole: string): Promise<Agent> {
    const agent = await this.agentRepository.findOne({
      where: { id: agentId },
      relations: ['user'],
    });

    if (!agent) throw new NotFoundException('Agent not found');

    const isOwner = agent.user?.role === UserRole.OWNER;

    if (adminRole === UserRole.GENERAL_MANAGER) {
      if (isOwner) {
        throw new ForbiddenException('Only Admin or Super Admin can verify Owners');
      }
      if (agent.approvalStatus === AgentApprovalStatus.PENDING) {
        agent.approvalStatus = AgentApprovalStatus.APPROVED_BY_GM;
      } else {
        throw new BadRequestException('Invalid approval state');
      }
    } else if (adminRole === UserRole.SUPER_ADMIN) {
      agent.approvalStatus = AgentApprovalStatus.ACTIVE;
      agent.isActive = true;
      if (agent.user) {
        agent.user.isActive = true;
        await this.userRepository.save(agent.user);
      }
    } else if (adminRole === UserRole.ADMIN) {
      if (!isOwner && agent.approvalStatus === AgentApprovalStatus.APPROVED_BY_GM) {
        // Admin is final approver for Agents verified by GM
        agent.approvalStatus = AgentApprovalStatus.ACTIVE;
        agent.isActive = true;
        if (agent.user) {
          agent.user.isActive = true;
          await this.userRepository.save(agent.user);
        }
      } else if (agent.approvalStatus === AgentApprovalStatus.PENDING) {
        agent.approvalStatus = AgentApprovalStatus.APPROVED_BY_ADMIN;
      } else {
        throw new BadRequestException('Invalid approval state');
      }
    } else {
      throw new BadRequestException('Only General Manager, Admin, or Super Admin can approve');
    }

    const saved = await this.agentRepository.save(agent);

    // SMS on final approval (ACTIVE)
    if (
      saved.approvalStatus === AgentApprovalStatus.ACTIVE &&
      saved.user?.mobileNumber
    ) {
      const password = saved.plainPassword || 'Contact support';
      if (saved.user.role === UserRole.OWNER) {
        await this.smsService.sendSms(
          saved.user.mobileNumber,
          `ATB Ltd এ OWNER ID হোল্ডার হিসেবে আপনাকে স্বাগতম। আপনার OWNER ID: ${saved.agentCode}, আপনার পাসওয়ার্ড: ${password}`,
        );
      } else if (saved.user.role === UserRole.AGENT) {
        await this.smsService.sendSms(
          saved.user.mobileNumber,
          `ATB Ltd এ AGENT হিসেবে আপনাকে স্বাগতম। আপনার AGENT ID: ${saved.agentCode}, আপনার পাসওয়ার্ড: ${password}`,
        );
      }
      saved.plainPassword = null;
      await this.agentRepository.save(saved);
    }

    // Notifications
    if (
      adminRole === UserRole.GENERAL_MANAGER &&
      saved.approvalStatus === AgentApprovalStatus.APPROVED_BY_GM
    ) {
      await this.notificationService.notifyRoles(
        [UserRole.ADMIN, UserRole.SUPER_ADMIN],
        NotificationType.SYSTEM_ALERT,
        'Agent Verified by GM — Final Approval Needed',
        `${saved.agentCode} verified by General Manager. Admin/SA final approval required.`,
        '/admin/approvals',
        agentId,
      );
    } else if (
      adminRole === UserRole.ADMIN &&
      saved.approvalStatus === AgentApprovalStatus.APPROVED_BY_ADMIN
    ) {
      await this.notificationService.notifyRoles(
        [UserRole.SUPER_ADMIN],
        NotificationType.SYSTEM_ALERT,
        'Approved by Admin — Final Approval Needed',
        `${saved.agentCode} approved by Admin. SA final approval required.`,
        '/admin/approvals',
        agentId,
      );
    }

    if (saved.approvalStatus === AgentApprovalStatus.ACTIVE) {
      await this.notificationService.notifyRoles(
        [UserRole.ADMIN, UserRole.GENERAL_MANAGER],
        NotificationType.SYSTEM_ALERT,
        'Agent Fully Approved',
        `${saved.agentCode} has been fully approved.`,
        '/admin/agents',
        agentId,
      );
    }

    await this.auditLogRepository.save({
      action: 'AGENT_APPROVED',
      entity: 'Agent',
      entityId: agentId,
      performedById: adminId,
      newValue: {
        agentCode: agent.agentCode,
        approvalStatus: saved.approvalStatus,
        approvedByRole: adminRole,
      },
    });

    return saved;
  }

  async declineAgent(
    agentId: string,
    adminId: string,
    adminRole: string,
    reason?: string,
  ): Promise<Agent> {
    if (adminRole !== UserRole.SUPER_ADMIN && adminRole !== UserRole.ADMIN) {
      throw new ForbiddenException('Only Admin or Super Admin can decline final approvals');
    }

    const agent = await this.agentRepository.findOne({
      where: { id: agentId },
      relations: ['user'],
    });

    if (!agent) throw new NotFoundException('Agent not found');
    const isOwner = agent.user?.role === UserRole.OWNER;
    if (isOwner && adminRole !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException('Only Super Admin can decline Owner approvals');
    }
    if (
      agent.approvalStatus !== AgentApprovalStatus.APPROVED_BY_ADMIN &&
      agent.approvalStatus !== AgentApprovalStatus.APPROVED_BY_GM
    ) {
      throw new BadRequestException('Agent is not awaiting final approval');
    }

    agent.approvalStatus = AgentApprovalStatus.REJECTED;
    agent.isActive = false;
    if (agent.user) {
      agent.user.isActive = false;
      await this.userRepository.save(agent.user);
    }

    const saved = await this.agentRepository.save(agent);
    await this.auditLogRepository.save({
      action: 'AGENT_DECLINED',
      entity: 'Agent',
      entityId: agentId,
      performedById: adminId,
      newValue: { agentCode: agent.agentCode, reason: reason || null },
    });

    return saved;
  }

  async requestDeactivation(
    agentId: string,
    requesterId: string,
    requesterRole: string,
  ): Promise<Agent> {
    const agent = await this.agentRepository.findOne({
      where: { id: agentId },
      relations: ['user'],
    });

    if (!agent) throw new NotFoundException('Agent not found');

    if (requesterRole === UserRole.SUPER_ADMIN) {
      agent.isActive = false;
      agent.approvalStatus = AgentApprovalStatus.DEACTIVATED;
      if (agent.user) {
        agent.user.isActive = false;
        await this.userRepository.save(agent.user);
      }
    } else if (requesterRole === UserRole.ADMIN || requesterRole === UserRole.GENERAL_MANAGER) {
      agent.approvalStatus = AgentApprovalStatus.DEACTIVATION_PENDING;
    } else if (requesterRole === UserRole.OWNER) {
      if (agent.parentAgentId !== requesterId) {
        throw new ForbiddenException('You can only deactivate your own agents');
      }
      agent.approvalStatus = AgentApprovalStatus.DEACTIVATION_PENDING;
    } else {
      throw new ForbiddenException('You do not have permission to deactivate');
    }

    return this.agentRepository.save(agent);
  }

  async approveDeactivation(agentId: string, adminId: string, adminRole: string): Promise<Agent> {
    const agent = await this.agentRepository.findOne({
      where: { id: agentId },
      relations: ['user'],
    });

    if (!agent) throw new NotFoundException('Agent not found');

    const isOwner = agent.user?.role === UserRole.OWNER;

    if (adminRole === UserRole.GENERAL_MANAGER) {
      if (isOwner) {
        throw new ForbiddenException('Only Admin or Super Admin can verify Owners');
      }
      agent.approvalStatus = AgentApprovalStatus.DEACTIVATION_APPROVED_BY_GM;
    } else if (adminRole === UserRole.SUPER_ADMIN) {
      agent.approvalStatus = AgentApprovalStatus.DEACTIVATED;
      agent.isActive = false;
      if (agent.user) {
        agent.user.isActive = false;
        await this.userRepository.save(agent.user);
      }
    } else if (adminRole === UserRole.ADMIN) {
      if (!isOwner && agent.approvalStatus === AgentApprovalStatus.DEACTIVATION_APPROVED_BY_GM) {
        agent.approvalStatus = AgentApprovalStatus.DEACTIVATED;
        agent.isActive = false;
        if (agent.user) {
          agent.user.isActive = false;
          await this.userRepository.save(agent.user);
        }
      } else {
        agent.approvalStatus = AgentApprovalStatus.DEACTIVATION_APPROVED_BY_ADMIN;
      }
    } else {
      throw new BadRequestException('Only General Manager, Admin, or Super Admin can approve deactivation');
    }

    return this.agentRepository.save(agent);
  }

  async declineDeactivation(
    agentId: string,
    adminId: string,
    adminRole: string,
    reason?: string,
  ): Promise<Agent> {
    if (adminRole !== UserRole.SUPER_ADMIN && adminRole !== UserRole.ADMIN) {
      throw new ForbiddenException('Only Admin or Super Admin can decline final approvals');
    }

    const agent = await this.agentRepository.findOne({
      where: { id: agentId },
      relations: ['user'],
    });

    if (!agent) throw new NotFoundException('Agent not found');
    if (
      agent.approvalStatus !== AgentApprovalStatus.DEACTIVATION_APPROVED_BY_ADMIN &&
      agent.approvalStatus !== AgentApprovalStatus.DEACTIVATION_APPROVED_BY_GM
    ) {
      throw new BadRequestException('Deactivation is not awaiting final approval');
    }

    agent.approvalStatus = AgentApprovalStatus.ACTIVE;
    agent.isActive = true;
    if (agent.user) {
      agent.user.isActive = true;
      await this.userRepository.save(agent.user);
    }

    const saved = await this.agentRepository.save(agent);
    await this.auditLogRepository.save({
      action: 'AGENT_DEACTIVATION_DECLINED',
      entity: 'Agent',
      entityId: agentId,
      performedById: adminId,
      newValue: { agentCode: agent.agentCode, reason: reason || null },
    });

    return saved;
  }

  async getPendingApprovals(userRole: string): Promise<{
    pendingCreates: Agent[];
    pendingDeactivations: Agent[];
  }> {
    let createWhere: any[] = [];
    let deactivationWhere: any[] = [];

    if (userRole === UserRole.GENERAL_MANAGER) {
      createWhere = [{ approvalStatus: AgentApprovalStatus.PENDING }];
      deactivationWhere = [{ approvalStatus: AgentApprovalStatus.DEACTIVATION_PENDING }];
    } else if (userRole === UserRole.ADMIN) {
      createWhere = [
        { approvalStatus: AgentApprovalStatus.APPROVED_BY_GM },
        { approvalStatus: AgentApprovalStatus.PENDING },
      ];
      deactivationWhere = [
        { approvalStatus: AgentApprovalStatus.DEACTIVATION_APPROVED_BY_GM },
        { approvalStatus: AgentApprovalStatus.DEACTIVATION_PENDING },
      ];
    } else if (userRole === UserRole.SUPER_ADMIN) {
      createWhere = [
        { approvalStatus: AgentApprovalStatus.APPROVED_BY_GM },
        { approvalStatus: AgentApprovalStatus.APPROVED_BY_ADMIN },
      ];
      deactivationWhere = [
        { approvalStatus: AgentApprovalStatus.DEACTIVATION_APPROVED_BY_GM },
        { approvalStatus: AgentApprovalStatus.DEACTIVATION_APPROVED_BY_ADMIN },
      ];
    }

    const rawCreates = await this.agentRepository.find({
      where: createWhere,
      relations: ['user', 'parentAgent', 'parentAgent.user'],
      order: { createdAt: 'DESC' },
    });

    const rawDeactivations = await this.agentRepository.find({
      where: deactivationWhere,
      relations: ['user'],
      order: { updatedAt: 'DESC' },
    });

    const filterByRoleScope = (items: Agent[], isDeactivation: boolean) =>
      items.filter((a) => {
        const targetRole = a.user?.role;
        if (userRole === UserRole.GENERAL_MANAGER) {
          return targetRole === UserRole.AGENT;
        }
        if (userRole === UserRole.ADMIN) {
          const gmStatus = isDeactivation
            ? AgentApprovalStatus.DEACTIVATION_APPROVED_BY_GM
            : AgentApprovalStatus.APPROVED_BY_GM;
          const pendingStatus = isDeactivation
            ? AgentApprovalStatus.DEACTIVATION_PENDING
            : AgentApprovalStatus.PENDING;
          if (targetRole === UserRole.AGENT) return a.approvalStatus === gmStatus;
          if (targetRole === UserRole.OWNER) return a.approvalStatus === pendingStatus;
          return false;
        }
        if (userRole === UserRole.SUPER_ADMIN) {
          if (targetRole === UserRole.OWNER) {
            const adminStatus = isDeactivation
              ? AgentApprovalStatus.DEACTIVATION_APPROVED_BY_ADMIN
              : AgentApprovalStatus.APPROVED_BY_ADMIN;
            return a.approvalStatus === adminStatus;
          }
          return true;
        }
        return false;
      });

    return {
      pendingCreates: filterByRoleScope(rawCreates, false),
      pendingDeactivations: filterByRoleScope(rawDeactivations, true),
    };
  }
}
