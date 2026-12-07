import {
	ConflictException,
	Injectable,
	NotFoundException,
} from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model } from 'mongoose'
import { Brand, BrandDocument } from '../brands/brand.schema'
import { Vehicle, VehicleDocument } from '../vehicles/vehicle.schema'
import { CreateModelDto } from './dto/create-model.dto'
import { UpdateModelDto } from './dto/update-model.dto'
import { ModelDocument } from './model.schema'

@Injectable()
export class ModelsService {
	constructor(
		@InjectModel(Model.name) private readonly modelModel: Model<ModelDocument>,
		@InjectModel(Brand.name) private readonly brandModel: Model<BrandDocument>,
		@InjectModel(Vehicle.name)
		private readonly vehicleModel: Model<VehicleDocument>,
	) {}

	private async ensureBrandExists(brandId: string) {
		const brand = await this.brandModel.findById(brandId).select('_id').lean()
		if (!brand) throw new NotFoundException('Brand not found')
	}

	async create(dto: CreateModelDto) {
		await this.ensureBrandExists(dto.brand)

		const name = dto.name.trim()
		const existing = await this.modelModel.findOne({ brand: dto.brand, name })
		if (existing) {
			throw new ConflictException('Model already exists for this brand')
		}

		return this.modelModel.create({ brand: dto.brand, name })
	}

	findAll(brand?: string) {
		return this.modelModel
			.find(brand ? { brand } : {})
			.sort({ name: 1 })
			.lean()
	}

	async findOne(id: string) {
		const model = await this.modelModel.findById(id).lean()
		if (!model) throw new NotFoundException('Model not found')
		return model
	}

	async update(id: string, dto: UpdateModelDto) {
		const current = await this.modelModel.findById(id)
		if (!current) throw new NotFoundException('Model not found')

		const brand = dto.brand ?? current.brand
		const name = dto.name?.trim() ?? current.name

		if (brand !== current.brand) {
			await this.ensureBrandExists(brand)
			const vehicleCount = await this.vehicleModel.countDocuments({
				model: id,
			} as any)
			if (vehicleCount > 0) {
				throw new ConflictException(
					'Cannot change the brand of a model that is used by vehicles',
				)
			}
		}

		const duplicate = await this.modelModel.findOne({ brand, name })
		if (duplicate && String(duplicate._id) !== id) {
			throw new ConflictException('Model already exists for this brand')
		}

		return this.modelModel
			.findByIdAndUpdate(id, { brand, name }, { returnDocument: 'after' })
			.lean()
	}

	async remove(id: string) {
		const vehicleCount = await this.vehicleModel.countDocuments({
			model: id,
		} as any)
		if (vehicleCount > 0) {
			throw new ConflictException(
				'Cannot delete a model that is used by vehicles',
			)
		}

		const model = await this.modelModel.findByIdAndDelete(id)
		if (!model) throw new NotFoundException('Model not found')
		return { success: true, message: 'Model deleted successfully' }
	}
}
