import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';
import { UserRole } from '../../../common/enums/user-role.enum';

export class CreateAdminDto {
  @IsString()
  @IsNotEmpty({ message: 'Full name is required' })
  fullName: string;

  @IsString()
  @IsNotEmpty({ message: 'Mobile number is required' })
  mobileNumber: string;

  @IsOptional()
  @IsEmail({}, { message: 'Must be a valid email address' })
  email?: string;

  @IsOptional()
  @IsString()
  @MinLength(6, { message: 'Password must be at least 6 characters long' })
  password?: string;

  @IsOptional()
  @IsIn([UserRole.ADMIN, UserRole.GENERAL_MANAGER, UserRole.ASSISTANT_GENERAL_MANAGER], {
    message: 'Role must be admin, general_manager, or assistant_general_manager',
  })
  role?: UserRole;

  @IsOptional()
  @IsString()
  permanentAddress?: string;

  @IsOptional()
  @IsBoolean()
  isTwoFactorEnabled?: boolean;
}
