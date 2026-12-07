import {
	BadRequestException,
	ConflictException,
	Injectable,
	NotFoundException,
} from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model } from 'mongoose'
import { CreatePromoCodeDto } from './dto/create-promo-code.dto'
import { UpdatePromoCodeDto } from './dto/update-promo-code.dto'
import {
	PromoCode,
	PromoCodeDocument,
	PromoCodeType,
} from './promo-code.schema'

@Injectable()
export class PromoCodesService {
	constructor(
		@InjectModel(PromoCode.name)
		private readonly promoCodeModel: Model<PromoCodeDocument>,
	) {}

	async create(dto: CreatePromoCodeDto): Promise<PromoCode> {
		const existing = await this.promoCodeModel.findOne({
			code: dto.code.toUpperCase(),
		})
		if (existing) {
			throw new ConflictException('Promo code already exists')
		}

		if (dto.type === PromoCodeType.PER_VEHICLE && !dto.vehicle) {
			throw new BadRequestException(
				'Vehicle ID is required for per-vehicle promo codes',
			)
		}

		const promoCode = new this.promoCodeModel({
			...dto,
			code: dto.code.toUpperCase(),
			startDate: new Date(dto.startDate),
			endDate: new Date(dto.endDate),
		})

		return promoCode.save()
	}

	async findAll(): Promise<PromoCode[]> {
		return this.promoCodeModel
			.find()
			.populate({
				path: 'vehicle',
				populate: [{ path: 'brand' }, { path: 'model' }],
			})
			.sort({ createdAt: -1 })
			.exec()
	}

	async findById(id: string): Promise<PromoCode> {
		const promoCode = await this.promoCodeModel
			.findById(id)
			.populate({
				path: 'vehicle',
				populate: [{ path: 'brand' }, { path: 'model' }],
			})
			.exec()
		if (!promoCode) {
			throw new NotFoundException(`Promo code with ID ${id} not found`)
		}
		return promoCode
	}

	async update(id: string, dto: UpdatePromoCodeDto): Promise<PromoCode> {
		const promoCode = await this.promoCodeModel.findById(id)
		if (!promoCode) {
			throw new NotFoundException(`Promo code with ID ${id} not found`)
		}

		if (dto.code && dto.code.toUpperCase() !== promoCode.code) {
			const existing = await this.promoCodeModel.findOne({
				code: dto.code.toUpperCase(),
			})
			if (existing) {
				throw new ConflictException('Promo code already exists')
			}
			promoCode.code = dto.code.toUpperCase()
		}

		if (dto.type) promoCode.type = dto.type
		if (dto.vehicle !== undefined) promoCode.vehicle = dto.vehicle
		if (dto.discountPercentage !== undefined)
			promoCode.discountPercentage = dto.discountPercentage
		if (dto.startDate) promoCode.startDate = new Date(dto.startDate)
		if (dto.endDate) promoCode.endDate = new Date(dto.endDate)
		if (dto.usageLimit !== undefined) promoCode.usageLimit = dto.usageLimit

		return promoCode.save()
	}

	async remove(id: string): Promise<{ message: string }> {
		const result = await this.promoCodeModel.findByIdAndDelete(id)
		if (!result) {
			throw new NotFoundException(`Promo code with ID ${id} not found`)
		}
		return { message: 'Promo code successfully deleted' }
	}
}
