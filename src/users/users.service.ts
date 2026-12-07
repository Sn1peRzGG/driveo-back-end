import {
	ConflictException,
	ForbiddenException,
	Injectable,
	InternalServerErrorException,
	NotFoundException,
} from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import * as bcrypt from 'bcrypt'
import { randomUUID } from 'crypto'
import { existsSync, mkdirSync } from 'fs'
import * as fs from 'fs/promises'
import { Model } from 'mongoose'
import { extname, join } from 'path'
import { cropImageToAspectRatio } from '../common/utils/image-processor.util'
import { CreateUserDto } from './dto/create-user.dto'
import { UpdateUserDto } from './dto/update-user.dto'
import { SavedVehicle, SavedVehicleDocument } from './saved-vehicle.schema'
import { User, UserDocument } from './user.schema'

@Injectable()
export class UsersService {
	constructor(
		@InjectModel(User.name) private readonly userModel: Model<UserDocument>,
		@InjectModel(SavedVehicle.name)
		private readonly savedVehicleModel: Model<SavedVehicleDocument>,
	) {}

	private readonly uploadPath = join(process.cwd(), 'public', 'users')

	private async saveFile(file: Express.Multer.File): Promise<string> {
		if (!existsSync(this.uploadPath)) {
			mkdirSync(this.uploadPath, { recursive: true })
		}

		const croppedBuffer = await cropImageToAspectRatio(file.buffer, 1 / 1)

		const filename = `${randomUUID()}${extname(file.originalname)}`
		const filepath = join(this.uploadPath, filename)
		await fs.writeFile(filepath, croppedBuffer)

		return `/users/${filename}`
	}

	private async deleteFile(path: string) {
		try {
			await fs.unlink(join(process.cwd(), 'public', path.replace(/^\/+/, '')))
		} catch {
			return
		}
	}

	private sanitizeUser(user: UserDocument | Record<string, unknown> | null) {
		if (!user) return null
		const source =
			typeof (user as UserDocument).toObject === 'function'
				? (user as UserDocument).toObject()
				: user
		const {
			password: _password,
			resetCode: _resetCode,
			resetCodeExpires: _resetCodeExpires,
			...safeUser
		} = source as Record<string, unknown>
		return safeUser
	}

	async create(dto: CreateUserDto, file?: Express.Multer.File) {
		const emailExists = await this.userModel.findOne({
			email: dto.email.toLowerCase(),
		})
		if (emailExists) throw new ConflictException('Email already exists')

		const phoneExists = await this.userModel.findOne({
			phoneNumber: dto.phoneNumber,
		})
		if (phoneExists) throw new ConflictException('Phone number already exists')

		let avatarUrl = ''
		try {
			const hashedPassword = await bcrypt.hash(dto.password, 10)
			if (file) avatarUrl = await this.saveFile(file)

			const user = await this.userModel.create({
				...dto,
				email: dto.email.toLowerCase(),
				password: hashedPassword,
				avatarUrl: avatarUrl || undefined,
			})
			return this.sanitizeUser(user)
		} catch {
			if (avatarUrl) await this.deleteFile(avatarUrl)
			throw new InternalServerErrorException('Failed to create user')
		}
	}

	private async getSavedCounts(userIds?: string[]) {
		const counts = await this.savedVehicleModel.aggregate<{
			_id: string
			count: number
		}>([
			...(userIds ? [{ $match: { userId: { $in: userIds } } }] : []),
			{
				$lookup: {
					from: 'vehicles',
					localField: 'vehicleId',
					foreignField: '_id',
					as: 'vehicle',
				},
			},
			{ $match: { 'vehicle.isDeleted': false } },
			{ $group: { _id: '$userId', count: { $sum: 1 } } },
		])
		return new Map(counts.map(item => [item._id, item.count]))
	}

	async findAll() {
		const [users, savedCounts] = await Promise.all([
			this.userModel.find().lean(),
			this.getSavedCounts(),
		])
		return users.map(user => ({
			...this.sanitizeUser(user),
			savedCount: savedCounts.get(String(user._id)) ?? 0,
		}))
	}

	async findOne(id: string) {
		const user = await this.userModel.findById(id).lean()
		if (!user) throw new NotFoundException('User not found')
		const savedCounts = await this.getSavedCounts([id])
		return { ...this.sanitizeUser(user), savedCount: savedCounts.get(id) ?? 0 }
	}

	async findByEmail(email: string) {
		return this.userModel
			.findOne({ email: email.toLowerCase() })
			.select('+password')
	}

	async findByEmailWithResetCode(email: string) {
		return this.userModel
			.findOne({ email: email.toLowerCase() })
			.select('+resetCode +resetCodeExpires')
	}

	async setResetCode(userId: string, code: string, expiresAt: Date) {
		await this.userModel.findByIdAndUpdate(userId, {
			resetCode: code,
			resetCodeExpires: expiresAt,
		})
	}

	async resetPassword(userId: string, newPassword: string) {
		const hashedPassword = await bcrypt.hash(newPassword, 10)
		await this.userModel.findByIdAndUpdate(userId, {
			password: hashedPassword,
			resetCode: null,
			resetCodeExpires: null,
		})
	}

	async update(
		id: string,
		dto: UpdateUserDto,
		currentUserRole: string,
		file?: Express.Multer.File,
	) {
		const current = await this.userModel.findById(id)
		if (!current) throw new NotFoundException('User not found')

		if (current.role === 'OWNER' && currentUserRole !== 'OWNER') {
			throw new ForbiddenException('You cannot modify the Owner account')
		}

		const updateData: any = { ...dto }
		if (dto.password) updateData.password = await bcrypt.hash(dto.password, 10)
		if (dto.email) updateData.email = dto.email.toLowerCase()
		if (dto.email && dto.email !== current.email) {
			const emailExists = await this.userModel.exists({
				email: updateData.email,
			})
			if (emailExists) throw new ConflictException('Email already exists')
		}
		if (dto.phoneNumber && dto.phoneNumber !== current.phoneNumber) {
			const phoneExists = await this.userModel.exists({
				phoneNumber: dto.phoneNumber,
			})
			if (phoneExists)
				throw new ConflictException('Phone number already exists')
		}

		let avatarUrl = current.avatarUrl
		try {
			if (file) {
				avatarUrl = await this.saveFile(file)
				if (current.avatarUrl) await this.deleteFile(current.avatarUrl)
			}
			const updated = await this.userModel
				.findByIdAndUpdate(
					id,
					{ ...updateData, avatarUrl },
					{ returnDocument: 'after' },
				)
				.lean()
			return this.sanitizeUser(updated)
		} catch {
			if (file && avatarUrl !== current.avatarUrl)
				await this.deleteFile(avatarUrl)
			throw new InternalServerErrorException('Update failed')
		}
	}

	async remove(id: string) {
		const user = await this.userModel.findByIdAndDelete(id)
		if (!user) throw new NotFoundException('User not found')
		if (user.avatarUrl) await this.deleteFile(user.avatarUrl)
		await this.savedVehicleModel.deleteMany({ userId: id })
		return { success: true }
	}

	async removeMe(id: string, currentUserRole: string) {
		const user = await this.userModel.findById(id)
		if (!user) throw new NotFoundException('User not found')

		if (user.role === 'OWNER' && currentUserRole !== 'OWNER') {
			throw new ForbiddenException('You cannot delete the Owner account')
		}

		await this.userModel.findByIdAndDelete(id)

		if (user.avatarUrl) {
			await this.deleteFile(user.avatarUrl)
		}
		await this.savedVehicleModel.deleteMany({ userId: id })

		return { success: true }
	}

	async toggleSavedVehicle(userId: string, vehicleId: string) {
		const existing = await this.savedVehicleModel.findOne({ userId, vehicleId })

		if (existing) {
			await this.savedVehicleModel.deleteOne({ _id: existing._id })
		} else {
			try {
				await this.savedVehicleModel.create({ userId, vehicleId })
			} catch {
				// Handle potential duplicate key error if the same vehicle is saved concurrently
			}
		}

		return this.getSavedVehicles(userId)
	}

	async getSavedVehicles(userId: string) {
		const favorites = await this.savedVehicleModel
			.find({ userId })
			.populate({
				path: 'vehicleId',
				match: { isDeleted: false },
				populate: [
					{ path: 'brand' },
					{ path: 'model' },
					{ path: 'category' },
					{ path: 'city' },
				],
			})
			.lean()

		return favorites
			.map(fav => fav.vehicleId)
			.filter(vehicle => vehicle !== null)
	}
}
