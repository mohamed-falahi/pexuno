import { useCallback, useEffect, useMemo, useState } from 'react';
import { LoaderCircle } from 'lucide-react';
import { useEncodingSupport } from '../hooks/useEncodingSupport';
import { useProcessedImage } from '../hooks/useProcessedImage';
import { computeGeometry } from '../processing/geometry';
import { toEngineSettings } from '../processing/settings';
import { downloadUrl } from '../utils/download';
import { readDeepLink } from '../utils/deepLink';
import { CompareSlider } from './CompareSlider';
import { ExportBar } from './ExportBar';
import { ResultMessages } from './ResultMessages';
import { ResultStats } from './ResultStats';
import { useMetadata } from '../hooks/useMetadata';
import { MetadataNote } from './MetadataNote';
import { PresetBar } from './PresetBar';
import { SettingsScope } from './SettingsScope';
import { ToolPanel } from './ToolPanel';
import './Editor.css';

/**
 * The open image: tools on one side, the real processed result on the other.
 * Settings are owned by the workspace (shared, or custom for this image);
 * the preview is produced by the processing engine, off the main thread.
 */
export function Editor({
  image,
  settings,
  fileName,
  patternName,
  custom,
  canCustomize,
  otherCount,
  onEdit,
  onFileName,
  onCustomize,
  presetLibrary,
  onAnnounce,
}) {
  const support = useEncodingSupport();
  const [tool, setTool] = useState(() => readDeepLink().tool ?? 'convert');
  const metadata = useMetadata(image);

  const engineSettings = useMemo(() => toEngineSettings(settings), [settings]);
  const processed = useProcessedImage({ image, settings: engineSettings, enabled: Boolean(support) });

  // Keep transparency info from the latest result for this image.
  const [alpha, setAlpha] = useState({ id: null, value: undefined });
  const resultAlpha = processed.result?.sourceId === image.id ? processed.result.hasAlpha : undefined;
  useEffect(() => {
    if (resultAlpha !== undefined) setAlpha({ id: image.id, value: resultAlpha });
  }, [resultAlpha, image.id]);

  const source = useMemo(
    () => ({
      width: image.width,
      height: image.height,
      hasAlpha: alpha.id === image.id ? alpha.value : undefined,
    }),
    [image.width, image.height, image.id, alpha],
  );
  const geometry = useMemo(
    () => computeGeometry(source.width, source.height, engineSettings.resize),
    [source.width, source.height, engineSettings.resize],
  );

  const busy = processed.status === 'processing' || !support;
  const showResult = processed.status === 'ready' || processed.status === 'processing';
  const result = showResult ? processed.result : null;
  const canDownload = processed.status === 'ready' && Boolean(processed.url) && !busy;

  const handleDownload = useCallback(
    (fileName) => {
      if (!processed.url) return;
      downloadUrl(processed.url, fileName);
      onAnnounce(`Downloading ${fileName}.`);
    },
    [processed.url, onAnnounce],
  );

  const aspectRatio = `${image.width} / ${image.height}`;

  return (
    <section className="editor" aria-label={`Edit ${image.name}`}>
      <div className="editor__main panel">
        <div className="editor__head">
          <div className="editor__title">
            <h2 title={image.name}>{image.name}</h2>
            <p>
              {image.format.label} · {image.width} × {image.height}
            </p>
          </div>
          {busy && (
            <span className="editor__busy" aria-hidden="true">
              <LoaderCircle className="spin" size={14} />
            </span>
          )}
        </div>

        <CompareSlider
          originalUrl={image.previewUrl}
          processedUrl={result ? processed.url : null}
          aspectRatio={aspectRatio}
          busy={busy}
          unavailable={processed.status === 'error'}
        />

        <div className="editor__details">
          <>
              <ResultMessages
                status={processed.status}
                result={result}
                error={processed.error}
                image={image}
              />
              <ResultStats image={image} result={result} stale={busy} />
              <MetadataNote info={metadata} />
              <ExportBar
                image={image}
                format={settings.format}
                fileName={fileName}
                patternName={patternName}
                onFileName={onFileName}
                canDownload={canDownload}
                onDownload={handleDownload}
              />
          </>
        </div>
      </div>

      <div className="editor__side">
        <ToolPanel
          image={image}
          source={source}
          settings={settings}
          dispatch={onEdit}
          support={support}
          geometry={geometry}
          tool={tool}
          onToolChange={setTool}
          presets={
            <PresetBar
              presets={presetLibrary}
              settings={settings}
              support={support}
              onApply={(preset, supportInfo) => {
                onEdit({ type: 'apply', settings: preset, support: supportInfo });
                onAnnounce('Preset applied.');
              }}
            />
          }
          scope={
            canCustomize ? (
              <SettingsScope
                custom={custom}
                onChange={onCustomize}
                imageName={image.name}
                otherCount={otherCount}
              />
            ) : null
          }
        />
      </div>
    </section>
  );
}
