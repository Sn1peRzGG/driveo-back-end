import {
	BadRequestException,
	Body,
	Controller,
	Delete,
	Get,
	HttpCode,
	HttpStatus,
	Param,
	Patch,
	Post,
	UploadedFile,
	UseGuards,
	UseInterceptors,
} from '@nestjs/common'
import { FileInterceptor } from '@nestjs/platform-express'
import {
	ApiBearerAuth,
	ApiConsumes,
	ApiOperation,
	ApiResponse,
	ApiTags,
} from '@nestjs/swagger'
import { JwtAuthGuard } from '../auth/jwt-auth.guard'
import { PoliciesGuard } from '../auth/policies.guard'
import { multerImageOptions } from '../common/config/multer.config'
import { CategoriesService } from './categories.service'
import { CreateCategoryDto } from './dto/create-category.dto'
import { UpdateCategoryDto } from './dto/update-category.dto'
import { CheckPolicies } from '../auth/check-policies.decorator'
import { Action } from '../auth/casl-ability.factory'

@ApiTags('Categories')
@Controller('categories')
export class CategoriesController {
	constructor(private readonly categoriesService: CategoriesService) {}

	@UseGuards(JwtAuthGuard, PoliciesGuard)
	@CheckPolicies(ability => ability.can(Action.Create, 'Category'))
	@ApiBearerAuth()
	@Post()
	@HttpCode(HttpStatus.CREATED)
	@UseInterceptors(FileInterceptor('file', multerImageOptions))
	@ApiConsumes('multipart/form-data')
	@ApiOperation({ summary: 'Create a new category (Fleet admin and higher)' })
	@ApiResponse({ status: 201, description: 'Category successfully created.' })
	@ApiResponse({
		status: 400,
		description: 'Validation failed or missing image.',
	})
	create(
		@Body() dto: CreateCategoryDto,
		@UploadedFile() file: Express.Multer.File,
	) {
		if (!file) {
			throw new BadRequestException({
				message: 'Validation failed',
				errors: {
					file: ['Image is required'],
				},
			})
		}
		return this.categoriesService.create(dto, file)
	}

	@Get()
	@ApiOperation({ summary: 'Get all categories' })
	@ApiResponse({ status: 200, description: 'Categories list retrieved.' })
	findAll() {
		return this.categoriesService.findAll()
	}

	@Get(':id')
	@ApiOperation({ summary: 'Get category by ID' })
	@ApiResponse({ status: 200, description: 'Category found.' })
	@ApiResponse({ status: 404, description: 'Category not found.' })
	findOne(@Param('id') id: string) {
		return this.categoriesService.findOne(id)
	}

	@UseGuards(JwtAuthGuard, PoliciesGuard)
	@CheckPolicies(ability => ability.can(Action.Update, 'Category'))
	@ApiBearerAuth()
	@Patch(':id')
	@UseInterceptors(FileInterceptor('file', multerImageOptions))
	@ApiConsumes('multipart/form-data')
	@ApiOperation({ summary: 'Update category by ID (Fleet admin and higher)' })
	@ApiResponse({ status: 200, description: 'Category successfully updated.' })
	@ApiResponse({ status: 404, description: 'Category not found.' })
	update(
		@Param('id') id: string,
		@Body() dto: UpdateCategoryDto,
		@UploadedFile() file?: Express.Multer.File,
	) {
		return this.categoriesService.update(id, dto, file)
	}

	@UseGuards(JwtAuthGuard, PoliciesGuard)
	@CheckPolicies(ability => ability.can(Action.Delete, 'Category'))
	@ApiBearerAuth()
	@Delete(':id')
	@ApiOperation({ summary: 'Delete category by ID (Fleet admin and higher)' })
	@ApiResponse({ status: 200, description: 'Category successfully deleted.' })
	@ApiResponse({ status: 404, description: 'Category not found.' })
	remove(@Param('id') id: string) {
		return this.categoriesService.remove(id)
	}
}
