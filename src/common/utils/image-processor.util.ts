import { BadRequestException } from '@nestjs/common'
import sharp from 'sharp'

export async function cropImageToAspectRatio(
	fileBuffer: Buffer,
	targetAspect: number,
): Promise<Buffer> {
	const image = sharp(fileBuffer).rotate()
	const metadata = await image.metadata()

	const width = metadata.width
	const height = metadata.height

	if (!width || !height) {
		throw new BadRequestException('Invalid image file')
	}

	const currentAspect = width / height

	let cropWidth = width
	let cropHeight = height
	let left = 0
	let top = 0

	if (currentAspect > targetAspect) {
		cropWidth = Math.round(height * targetAspect)
		left = Math.round((width - cropWidth) / 2)
	} else if (currentAspect < targetAspect) {
		cropHeight = Math.round(width / targetAspect)
		top = Math.round((height - cropHeight) / 2)
	}

	return image
		.extract({ left, top, width: cropWidth, height: cropHeight })
		.toBuffer()
}
