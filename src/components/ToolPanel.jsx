import { useRef } from 'react';
import { ArrowLeftRight, Scaling, SlidersHorizontal } from 'lucide-react';
import { DEFAULT_SETTINGS } from '../processing/settings';
import { CompressTool } from './tools/CompressTool';
import { ConvertTool } from './tools/ConvertTool';
import { ResizeTool } from './tools/ResizeTool';
import './ToolPanel.css';

const TOOLS = [
  { id: 'convert', label: 'Convert', Icon: ArrowLeftRight },
  { id: 'compress', label: 'Compress', Icon: SlidersHorizontal },
  { id: 'resize', label: 'Resize', Icon: Scaling },
];

/** All three tools feed one pipeline; the tabs only decide which settings are on screen. */
function isCustomised(toolId, settings) {
  if (toolId === 'compress') {
    return (
      settings.compress.mode !== DEFAULT_SETTINGS.compress.mode ||
      settings.compress.quality !== DEFAULT_SETTINGS.compress.quality
    );
  }
  if (toolId === 'resize') return settings.resize.mode !== 'none';
  return false;
}

export function ToolPanel({ image, source, settings, dispatch, support, geometry, tool, onToolChange, scope, presets }) {
  const tabRefs = useRef({});
  const activeIndex = TOOLS.findIndex((entry) => entry.id === tool);

  const select = (index) => {
    const next = TOOLS[index];
    onToolChange(next.id);
    tabRefs.current[next.id]?.focus();
  };

  const handleKeyDown = (event) => {
    const last = TOOLS.length - 1;
    const moves = {
      ArrowRight: activeIndex === last ? 0 : activeIndex + 1,
      ArrowLeft: activeIndex === 0 ? last : activeIndex - 1,
      Home: 0,
      End: last,
    };
    if (event.key in moves) {
      event.preventDefault();
      select(moves[event.key]);
    }
  };

  return (
    <section className="panel tools" aria-label="Tools">
      {scope}
      {presets}
      <div className="tabs" role="tablist" aria-label="Tools" onKeyDown={handleKeyDown}>
        {TOOLS.map(({ id, label, Icon }) => {
          const selected = id === tool;
          const customised = isCustomised(id, settings);
          return (
            <button
              key={id}
              ref={(node) => {
                tabRefs.current[id] = node;
              }}
              type="button"
              role="tab"
              id={`tab-${id}`}
              className="tabs__tab"
              aria-selected={selected}
              aria-controls={`panel-${id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => onToolChange(id)}
            >
              <Icon size={15} aria-hidden="true" />
              {label}
              {customised && (
                <>
                  <span className="tabs__dot" aria-hidden="true" />
                  <span className="sr-only">(customised)</span>
                </>
              )}
            </button>
          );
        })}
      </div>

      <div
        className="tools__body"
        role="tabpanel"
        id={`panel-${tool}`}
        aria-labelledby={`tab-${tool}`}
      >
        {tool === 'convert' && (
          <ConvertTool
            image={image}
            source={source}
            settings={settings}
            dispatch={dispatch}
            support={support}
          />
        )}
        {tool === 'compress' && <CompressTool settings={settings} dispatch={dispatch} />}
        {tool === 'resize' && (
          <ResizeTool source={source} settings={settings} dispatch={dispatch} geometry={geometry} />
        )}
      </div>

      <p className="tools__footer">
        Settings from all three tabs are applied together. A dot marks a tab with changes.
      </p>
    </section>
  );
}
