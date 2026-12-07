import {
	ConflictException,
	Injectable,
	NotFoundException,
} from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model } from 'mongoose'
import { Model as CarModel, ModelDocument } from '../models/model.schema'
import { Vehicle, VehicleDocument } from '../vehicles/vehicle.schema'
import { Brand, BrandDocument } from './brand.schema'
import { CreateBrandDto } from './dto/create-brand.dto'
import { UpdateBrandDto } from './dto/update-brand.dto'

@Injectable()
export class BrandsService {
	constructor(
		@InjectModel(Brand.name) private readonly brandModel: Model<BrandDocument>,
		@InjectModel(CarModel.name)
		private readonly modelModel: Model<ModelDocument>,
		@InjectModel(Vehicle.name)
		private readonly vehicleModel: Model<VehicleDocument>,
	) {}

	async create(dto: CreateBrandDto) {
		const brand = await this.brandModel.findOne({ name: dto.name.trim() })
		if (brand) throw new ConflictException('Brand already exists')
		return this.brandModel.create({ name: dto.name.trim() })
	}

	findAll() {
		return this.brandModel.find().sort({ name: 1 }).lean()
	}

	async findOne(id: string) {
		const brand = await this.brandModel.findById(id).lean()
		if (!brand) throw new NotFoundException('Brand not found')
		return brand
	}

	async update(id: string, dto: UpdateBrandDto) {
		const current = await this.brandModel.findById(id)
		if (!current) throw new NotFoundException('Brand not found')
		if (!dto.name) return current

		const name = dto.name.trim()
		const duplicate = await this.brandModel.findOne({ name })
		if (duplicate && String(duplicate._id) !== id) {
			throw new ConflictException('Brand already exists')
		}

		return this.brandModel
			.findByIdAndUpdate(id, { name }, { returnDocument: 'after' })
			.lean()
	}

	async remove(id: string) {
		const [modelCount, vehicleCount] = await Promise.all([
			this.modelModel.countDocuments({ brand: id }),
			this.vehicleModel.countDocuments({ brand: id }),
		])
		if (modelCount > 0 || vehicleCount > 0) {
			throw new ConflictException(
				'Cannot delete a brand that has models or vehicles',
			)
		}

		const brand = await this.brandModel.findByIdAndDelete(id)
		if (!brand) throw new NotFoundException('Brand not found')
		return { success: true, message: 'Brand deleted successfully' }
	}
}
