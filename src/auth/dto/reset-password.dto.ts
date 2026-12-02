import { ApiProperty } from '@nestjs/swagger'
import { IsEmail, IsNotEmpty, IsString, Length, Matches } from 'class-validator'

export class ResetPasswordDto {
	@ApiProperty({ example: 'john.doe@example.com' })
	@IsEmail({}, { message: 'Please enter a valid email address' })
	@IsNotEmpty()
	email!: string

	@ApiProperty({ example: '123456' })
	@IsString()
	@Length(6, 6, { message: 'Verification code must be 6 digits' })
	code!: string

	@ApiProperty({ example: 'NewPass123' })
	@IsString()
	@Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/, {
		message:
			'Password must contain at least 8 characters, 1 uppercase letter, 1 lowercase letter and 1 number',
	})
	newPassword!: string
}
