import {
	Body,
	Controller,
	Delete,
	Get,
	Param,
	Patch,
	Post,
	Query,
	UseGuards,
} from '@nestjs/common'
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger'
import { Action } from '../auth/casl-ability.factory'
import { CheckPolicies } from '../auth/check-policies.decorator'
import { JwtAuthGuard } from '../auth/jwt-auth.guard'
import { PoliciesGuard } from '../auth/policies.guard'
import { CreateModelDto } from './dto/create-model.dto'
import { UpdateModelDto } from './dto/update-model.dto'
import { ModelsService } from './models.service'

@ApiTags('Models')
@Controller('models')
export class ModelsController {
	constructor(private readonly modelsService: ModelsService) {}

	@Get()
	@ApiOperation({ summary: 'Get all models, optionally filtered by brand' })
	findAll(@Query('brand') brand?: string) {
		return this.modelsService.findAll(brand)
	}

	@Get(':id')
	@ApiOperation({ summary: 'Get model by ID' })
	findOne(@Param('id') id: string) {
		return this.modelsService.findOne(id)
	}

	@Post()
	@UseGuards(JwtAuthGuard, PoliciesGuard)
	@CheckPolicies(ability => ability.can(Action.Create, 'Model'))
	@ApiBearerAuth()
	@ApiOperation({ summary: 'Create a model (Fleet admin and higher)' })
	create(@Body() dto: CreateModelDto) {
		return this.modelsService.create(dto)
	}

	@Patch(':id')
	@UseGuards(JwtAuthGuard, PoliciesGuard)
	@CheckPolicies(ability => ability.can(Action.Update, 'Model'))
	@ApiBearerAuth()
	@ApiOperation({ summary: 'Update a model (Fleet admin and higher)' })
	update(@Param('id') id: string, @Body() dto: UpdateModelDto) {
		return this.modelsService.update(id, dto)
	}

	@Delete(':id')
	@UseGuards(JwtAuthGuard, PoliciesGuard)
	@CheckPolicies(ability => ability.can(Action.Delete, 'Model'))
	@ApiBearerAuth()
	@ApiOperation({ summary: 'Delete a model (Fleet admin and higher)' })
	remove(@Param('id') id: string) {
		return this.modelsService.remove(id)
	}
}
