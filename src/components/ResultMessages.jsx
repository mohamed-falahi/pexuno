import { IMAGE_FORMATS } from '../constants/formats';
import { formatBytes } from '../utils/formatBytes';
import { Callout } from './ui/Callout';

/**
 * Plain-language messages about what actually happened. Each one is derived
 * from the real result: nothing is shown as a prediction.
 */
export function ResultMessages({ status, result, error, image }) {
  const messages = [];
  const format = result ? IMAGE_FORMATS[result.formatId] : null;

  if (status === 'error') {
    messages.push(
      <Callout key="error" tone="error" title="Couldn't process this image">
        {error}
      </Callout>,
    );
  }

  if (result && status === 'ready') {
    const { target } = result;

    if (target?.unsupported) {
      messages.push(
        <Callout key="target" tone="info" title="Target size not applied">
          {format.label} is lossless, so its size can&apos;t be tuned with a quality setting. Choose
          WebP or JPEG, or reduce the dimensions in Resize.
        </Callout>,
      );
    } else if (target && target.met) {
      messages.push(
        <Callout key="target" tone="success" title="Target size reached">
          {result.quality === 100
            ? `Already under ${formatBytes(target.bytes)} at the highest quality (100).`
            : `Quality ${result.quality} is the highest that fits under ${formatBytes(target.bytes)}.`}{' '}
          The file is {formatBytes(result.size)}.
        </Callout>,
      );
    } else if (target) {
      messages.push(
        <Callout key="target" tone="warning" title="Couldn't reach the target size">
          Even at the lowest quality (1), the {format.label} file is {formatBytes(result.size)},
          which is over {formatBytes(target.bytes)}. Reduce the dimensions in Resize, choose a
          higher target, or try another format.
        </Callout>,
      );
    }

    if (result.size > image.size && !target) {
      messages.push(
        <Callout key="larger" tone="warning" title="The result is larger than the original">
          {format.label} at this quality and size takes more space than the original file. Lower the
          quality, reduce the dimensions, or choose another format.
        </Callout>,
      );
    }
  }

  if (messages.length === 0) return null;
  return <div className="messages">{messages}</div>;
}
