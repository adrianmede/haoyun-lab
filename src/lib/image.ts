import Taro from '@tarojs/taro'

export async function compressPalmImage(filePath: string) {
  if (Taro.getEnv() === Taro.ENV_TYPE.WEAPP && typeof wx !== 'undefined' && wx.compressImage) {
    const info = await Taro.getImageInfo({ src: filePath })
    const scale = Math.min(1, 1280 / Math.max(info.width, info.height))
    const result = await new Promise<{ tempFilePath: string }>((resolve, reject) => {
      wx.compressImage!({
        src: filePath,
        quality: scale < 1 ? 78 : 82,
        compressedWidth: Math.max(1, Math.round(info.width * scale)),
        compressedHeight: Math.max(1, Math.round(info.height * scale)),
        success: resolve,
        fail: reject,
      })
    })
    return result.tempFilePath
  }

  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const image = new Image()
    image.src = filePath
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve()
      image.onerror = () => reject(new Error('图片读取失败'))
    })
    const scale = Math.min(1, 1280 / Math.max(image.naturalWidth, image.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.82))
    if (blob) return URL.createObjectURL(blob)
  }

  return filePath
}

export async function uploadPalmImage(filePath: string) {
  if (Taro.getEnv() === Taro.ENV_TYPE.WEAPP && typeof wx !== 'undefined' && wx.cloud) {
    const path = `palm-temp/${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`
    return (await wx.cloud.uploadFile({ cloudPath: path, filePath })).fileID
  }
  return `mock://palm/${Date.now()}.jpg`
}
