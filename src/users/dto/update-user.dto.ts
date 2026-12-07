import { ApiPropertyOptional, PartialType } from '@nestjs/swagger'
import { IsEnum, IsOptional } from 'class-validator'
import { CreateUserDto } from './create-user.dto'

export class UpdateUserDto extends PartialType(CreateUserDto) {
	@ApiPropertyOptional({
		enum: ['USER', 'ADMIN', 'FLEET_ADMIN', 'SYSADMIN', 'OWNER'],
		example: 'ADMIN',
		description: 'User role',
	})
	@IsOptional()
	@IsEnum(['USER', 'ADMIN', 'FLEET_ADMIN', 'SYSADMIN', 'OWNER'], {
		message:
			'role must be one of the following values: USER, ADMIN, FLEET_ADMIN, SYSADMIN, OWNER',
	})
	role?: string
}
