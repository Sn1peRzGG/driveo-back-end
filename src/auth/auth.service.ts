import {
	BadRequestException,
	Injectable,
	NotFoundException,
	UnauthorizedException,
} from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import * as bcrypt from 'bcrypt'
import { randomInt } from 'crypto'
import { CreateUserDto } from '../users/dto/create-user.dto'
import { UsersService } from '../users/users.service'
import { ForgotPasswordDto } from './dto/forgot-password.dto'
import { ResetPasswordDto } from './dto/reset-password.dto'

interface ValidatedUser {
	_id: string
	email: string
	role: string
	[key: string]: unknown
}

@Injectable()
export class AuthService {
	constructor(
		private usersService: UsersService,
		private jwtService: JwtService,
	) {}

	async validateUser(
		email: string,
		pass: string,
	): Promise<ValidatedUser | null> {
		const user = await this.usersService.findByEmail(email)

		if (
			!user ||
			!user.password ||
			!(await bcrypt.compare(pass, user.password))
		) {
			throw new UnauthorizedException('Invalid email or password')
		}

		const { password: _password, ...result } = user.toObject()
		return result
	}

	generateToken(user: ValidatedUser): { access_token: string } {
		const payload = { email: user.email, sub: user._id, role: user.role }
		return {
			access_token: this.jwtService.sign(payload),
		}
	}

	async signup(dto: CreateUserDto) {
		const user = await this.usersService.create(dto)
		const tokenData = this.generateToken(user as ValidatedUser)

		return {
			user,
			access_token: tokenData.access_token,
		}
	}

	async forgotPassword(dto: ForgotPasswordDto) {
		const user = await this.usersService.findByEmail(dto.email)
		if (!user) {
			throw new NotFoundException('No account found with this email address')
		}

		const code = randomInt(100000, 1000000).toString()
		const expiresAt = new Date(Date.now() + 15 * 60 * 1000)

		await this.usersService.setResetCode(user._id, code, expiresAt)

		return {
			message: 'Reset code generated',
			code,
		}
	}

	async resetPassword(dto: ResetPasswordDto) {
		const user = await this.usersService.findByEmailWithResetCode(dto.email)
		if (!user || !user.resetCode || !user.resetCodeExpires) {
			throw new BadRequestException('Invalid or expired reset code')
		}

		if (new Date() > new Date(user.resetCodeExpires)) {
			throw new BadRequestException('Reset code has expired')
		}

		if (user.resetCode !== dto.code) {
			throw new BadRequestException('Invalid verification code')
		}

		await this.usersService.resetPassword(user._id, dto.newPassword)

		return {
			message: 'Password successfully updated',
		}
	}
}
