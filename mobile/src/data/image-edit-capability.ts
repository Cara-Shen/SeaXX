import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';
export const imageEditUpdateMessage = '当前手机开发版未包含图片编辑组件，请之后通过电脑更新安装。原图仍保留，可以取消编辑或直接使用原图。';
export function canProcessPostImage() {
  return Platform.OS === 'web' || Boolean(requireOptionalNativeModule('ExpoImageManipulator'));
}
