import React, { useRef } from 'react';

interface UploaderProps {
  label: string;
  accept: string;
  multiple?: boolean;
  onFilesSelected: (files: File[]) => void;
  icon: React.ReactNode;
  subtext?: string;
}

const Uploader: React.FC<UploaderProps> = ({ label, accept, multiple = false, onFilesSelected, icon, subtext }) => {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onFilesSelected(Array.from(e.target.files));
    }
    // Reset value to allow re-upload of same file if needed
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <div 
      onClick={() => inputRef.current?.click()}
      className="border-2 border-dashed border-slate-700 bg-slate-800/50 hover:bg-slate-800 hover:border-blue-500 transition-all cursor-pointer rounded-xl p-6 flex flex-col items-center justify-center text-center group h-full"
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        onChange={handleChange}
        className="hidden"
      />
      <div className="mb-3 text-slate-400 group-hover:text-blue-400 transition-colors">
        {icon}
      </div>
      <h3 className="text-sm font-semibold text-slate-200">{label}</h3>
      {subtext && <p className="text-xs text-slate-500 mt-1">{subtext}</p>}
    </div>
  );
};

export default Uploader;