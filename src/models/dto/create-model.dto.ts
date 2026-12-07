import { ApiProperty } from '@nestjs/swagger'
import { IsString, IsUUID, MaxLength, MinLength } from 'class-validator'

export class CreateModelDto {
	@ApiProperty({
		example: 'Model X',
		description: 'Model name, unique within its brand',
	})
	@IsString()
	@MinLength(2)
	@MaxLength(100)
	name!: string

	@ApiProperty({
		example: 'b6f1c2e4-3a5d-4c7e-9f10-2d8a6e5b7c41',
		description: 'ID of the brand this model belongs to',
	})
	@IsUUID()
	brand!: string
}
