import { getCloudinary } from '../config/cloudinary.js'

export async function uploadImage(buffer: Buffer, folder: string) {
  const cloudinary = getCloudinary()
  return new Promise<{ url: string; publicId: string }>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream({ folder, resource_type: 'image' }, (error, result) => {
      if (error || !result) { reject(error ?? new Error('Image upload failed')); return }
      resolve({ url: result.secure_url, publicId: result.public_id })
    })
    stream.end(buffer)
  })
}
