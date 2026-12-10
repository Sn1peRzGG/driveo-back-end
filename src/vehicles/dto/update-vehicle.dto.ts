import { PartialType } from '@nestjs/mapped-types'
import { ApiPropertyOptional } from '@nestjs/swagger'
import { Transform } from 'class-transformer'
import { IsArray, IsBoolean, IsOptional, IsString } from 'class-validator'
import { CreateVehicleDto } from './create-vehicle.dto'

const toBoolean = ({ value }: { value: unknown }) => {
	if (typeof value === 'boolean') return value
	if (typeof value === 'string') {
		if (value.toLowerCase() === 'true') return true
		if (value.toLowerCase() === 'false') return false
	}
	return value
}

export class UpdateVehicleDto extends PartialType(CreateVehicleDto) {
	@ApiPropertyOptional({
		type: [String],
		description: 'Existing image URLs to keep during update',
		example: ['/vehicles/uuid.jpg'],
	})
	@IsOptional()
	@Transform(({ value }) => {
		if (typeof value === 'string') return [value]
		return value
	})
	@IsArray()
	@IsString({ each: true })
	existingImages?: string[]

	@ApiPropertyOptional({ example: true })
	@IsOptional()
	@Transform(toBoolean)
	@IsBoolean()
	isAvailable?: boolean

	@ApiPropertyOptional({ example: false })
	@IsOptional()
	@Transform(toBoolean)
	@IsBoolean()
	isDeleted?: boolean
}
