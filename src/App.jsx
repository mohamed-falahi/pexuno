import { useCallback, useMemo, useState } from 'react';
import { BatchPanel } from './components/BatchPanel';
import { resolveFileName } from './batch/resolveName';
import { Editor } from './components/Editor';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { Notices } from './components/Notices';
import { UploadZone } from './components/UploadZone';
import { Workspace } from './components/Workspace';
import { useAvifSupport } from './hooks/useAvifSupport';
import { useBatchQueue } from './hooks/useBatchQueue';
import { useBatchSettings } from './hooks/useBatchSettings';
import { useEngineInfo } from './hooks/useEngineInfo';
import { useFileDrop } from './hooks/useFileDrop';
import { useImageWorkspace } from './hooks/useImageWorkspace';
import { usePresets } from './hooks/usePresets';
import { useInstallPrompt } from './hooks/useInstallPrompt';
import { usePasteImages } from './hooks/usePasteImages';
import { useNotices } from './hooks/useNotices';
import { useTheme } from './hooks/useTheme';
import { buildFeedback } from './utils/buildFeedback';
import './App.css';

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const avifSupported = useAvifSupport();
  const { canInstall, install } = useInstallPrompt();
  const { notices, pushNotice, dismissNotice } = useNotices();
  const [announcement, setAnnouncement] = useState(null);

  const {
    images,
    selectedIds,
    activeId,
    setActiveId,
    pendingCount,
    addFiles,
    removeImage,
    clearAll,
    toggleSelected,
    toggleAll,
  } = useImageWorkspace();

  const announce = useCallback((text) => {
    setAnnouncement((previous) => ({ id: (previous?.id ?? 0) + 1, text }));
  }, []);

  const handleFiles = useCallback(
    async (files) => {
      const result = await addFiles(files);
      if (result.discarded) return;

      const { notices: newNotices, announcement: spoken } = buildFeedback(result);
      newNotices.forEach(pushNotice);
      if (spoken) announce(spoken);
    },
    [addFiles, pushNotice, announce],
  );

  const engineInfo = useEngineInfo();
  const batch = useBatchSettings(images);
  const presetLibrary = usePresets();
  const queue = useBatchQueue({ images, selectedIds, batchState: batch.state, onAnnounce: announce });
  const { edit, customize, rename } = batch;

  usePasteImages(handleFiles);
  const isDragging = useFileDrop(handleFiles);
  const activeImage = useMemo(
    () => images.find((image) => image.id === activeId) ?? null,
    [images, activeId],
  );

  const handleEdit = useCallback((action) => activeId && edit(activeId, action), [activeId, edit]);
  const handleFileName = useCallback((value) => activeId && rename(activeId, value), [activeId, rename]);
  const handleCustomize = useCallback(
    (enabled) => activeId && customize(activeId, enabled),
    [activeId, customize],
  );
  const handleOpen = useCallback(
    (id) => {
      setActiveId(id);
      document.querySelector('.editor')?.scrollIntoView({ block: 'start', behavior: 'auto' });
    },
    [setActiveId],
  );

  return (
    <div className="app">
      <Header theme={theme} onToggleTheme={toggleTheme} canInstall={canInstall} onInstall={install} />

      <main className="container main">
        <Hero />

        <UploadZone
          compact={images.length > 0}
          isDragging={isDragging}
          avifSupported={avifSupported}
          onFiles={handleFiles}
        />

        <Notices notices={notices} onDismiss={dismissNotice} />

        {activeImage && (
          <Editor
            image={activeImage}
            settings={batch.settingsFor(activeImage.id)}
            fileName={batch.state.names[activeImage.id] ?? ''}
            patternName={resolveFileName({
              typedName: '',
              pattern: batch.state.pattern,
              image: activeImage,
              index: images.findIndex((image) => image.id === activeImage.id),
              formatId: batch.settingsFor(activeImage.id).format,
            })}
            custom={Boolean(batch.state.overrides[activeImage.id])}
            canCustomize={images.length > 1}
            otherCount={images.length - 1}
            onEdit={handleEdit}
            onFileName={handleFileName}
            onCustomize={handleCustomize}
            presetLibrary={presetLibrary}
            onAnnounce={announce}
          />
        )}

        {images.length > 0 && (
          <BatchPanel
            images={images}
            selectedIds={selectedIds}
            batchState={batch.state}
            engineInfo={engineInfo}
            queue={queue}
            onOpen={handleOpen}
            onPatternChange={batch.setPattern}
          />
        )}

        <Workspace
          images={images}
          selectedIds={selectedIds}
          activeId={activeId}
          customIds={batch.state.overrides}
          pendingCount={pendingCount}
          onToggle={toggleSelected}
          onOpen={handleOpen}
          onRemove={removeImage}
          onClear={clearAll}
          onToggleAll={toggleAll}
          onAnnounce={announce}
        />
      </main>

      <Footer />

      {/* Politely announces results to screen readers. */}
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announcement && <span key={announcement.id}>{announcement.text}</span>}
      </div>
    </div>
  );
}
