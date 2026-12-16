import { useId } from 'react';
import { Download } from 'lucide-react';
import { buildOutputName, defaultOutputBase, sanitizeFileName } from '../utils/fileNames';
import { Field } from './ui/Field';

export function ExportBar({ image, format, fileName, patternName, onFileName, canDownload, onDownload }) {
  const inputId = useId();
  const outputName = buildOutputName({
    customName: fileName || patternName,
    originalName: image.name,
    formatId: format,
  });

  return (
    <div className="export">
      <div className="export__name">
        <Field label="File name" htmlFor={inputId} hint={`Saves as ${outputName}`}>
          <input
            id={inputId}
            className="input"
            type="text"
            autoComplete="off"
            spellCheck={false}
            maxLength={120}
            placeholder={patternName ? sanitizeFileName(patternName) : defaultOutputBase(image.name)}
            value={fileName}
            onChange={(event) => onFileName(event.target.value)}
          />
        </Field>
      </div>

      <button
        type="button"
        className="btn btn--primary export__button"
        disabled={!canDownload}
        onClick={() => onDownload(outputName)}
      >
        <Download size={16} aria-hidden="true" />
        Download
      </button>
    </div>
  );
}
