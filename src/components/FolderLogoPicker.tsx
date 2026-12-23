import React, { useId, useState } from 'react';
import { FlaskConical, Folder, ImagePlus, Loader2, Trash2 } from 'lucide-react';
import { compressImageFileToLogo, isValidSimLogoUrl } from '../utils/logoHelper';

interface FolderLogoPickerProps {
  lang: 'bn' | 'en';
  value: string;
  onChange: (nextLogo: string) => void;
  variant?: 'home-sim' | 'sub-folder';
}

export const FolderLogoPicker: React.FC<FolderLogoPickerProps> = ({
  lang,
  value,
  onChange,
  variant = 'home-sim',
}) => {
  const isBn = lang === 'bn';
  const inputId = useId();
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');

  const validLogo = isValidSimLogoUrl(value) ? value.trim() : '';

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    setProcessing(true);
    try {
      const dataUrl = await compressImageFileToLogo(file);
      onChange(dataUrl);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isBn
            ? 'লোগো ইমেজটি প্রসেস করা যায়নি।'
            : 'Could not process the selected image.'
      );
    } finally {
      setProcessing(false);
    }
  }

  return (
    <div className="field-group">
      <span className="field-label">
        {isBn ? 'ফোল্ডারের লোগো (ঐচ্ছিক)' : 'Folder Logo (Optional)'}
      </span>
      <div className="logo-picker-box">
        <div className="logo-preview-wrap">
          {validLogo ? (
            <img src={validLogo} alt="" className="logo-preview-img" />
          ) : variant === 'home-sim' ? (
            <span className="type-icon-box type-sim-folder" style={{ width: 42, height: 42 }}>
              <FlaskConical size={20} />
            </span>
          ) : (
            <span className="exam-folder-icon" style={{ width: 42, height: 42 }}>
              <Folder size={20} />
            </span>
          )}
        </div>

        <div className="logo-picker-controls">
          <div className="logo-picker-actions">
            <label
              htmlFor={inputId}
              className="btn btn-secondary btn-sm"
              style={{ minHeight: 36, cursor: processing ? 'wait' : 'pointer' }}
            >
              {processing ? (
                <Loader2 size={14} className="spin-icon" />
              ) : (
                <ImagePlus size={14} />
              )}
              <span>
                {validLogo
                  ? isBn
                    ? 'লোগো পরিবর্তন'
                    : 'Change Logo'
                  : isBn
                    ? 'লোগো দিন'
                    : 'Choose Logo'}
              </span>
            </label>
            <input
              id={inputId}
              type="file"
              accept="image/*"
              className="sr-only"
              disabled={processing}
              onChange={(e) => void handleFileChange(e)}
            />
            {validLogo && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ minHeight: 36, color: 'var(--danger)' }}
                onClick={() => {
                  setError('');
                  onChange('');
                }}
              >
                <Trash2 size={14} />
                <span>{isBn ? 'মুছুন' : 'Remove'}</span>
              </button>
            )}
          </div>
          <div className="logo-picker-hint">
            {isBn
              ? 'PNG, JPG বা WebP ইমেজ দিলে অটোমেটিক রিসাইজ হয়ে সেভ হবে।'
              : 'PNG, JPG, or WebP images are automatically resized and saved.'}
          </div>
          {error && (
            <div className="field-error" style={{ marginTop: 4 }}>
              {error}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
