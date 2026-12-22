import { useRef, useState, type DragEvent } from 'react';
import { Button } from './Button.js';
import { cx } from './cx.js';
import { Search, Upload } from './icons.js';
import './fields.css';

/** A labelled search box; the label stays available to assistive technology. */
export function SearchField(props: {
  label: string;
  placeholder: string;
  value: string;
  onChange(value: string): void;
}) {
  return (
    <label className="x-search">
      <span className="x-sr">{props.label}</span>
      <Search className="x-icon x-search-icon" aria-hidden="true" />
      <input
        type="search"
        dir="auto"
        className="x-input x-search-input"
        placeholder={props.placeholder}
        value={props.value}
        onChange={(event) => props.onChange(event.target.value)}
      />
    </label>
  );
}

interface FileDropProps {
  title: string;
  hint: string;
  action: string;
  accept: string;
  onFiles(files: File[]): void;
}

/** Drop files here or choose them; the native file picker stays the real control. */
export function FileDrop(props: FileDropProps) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const drop = (event: DragEvent) => {
    event.preventDefault();
    setOver(false);
    props.onFiles([...event.dataTransfer.files]);
  };
  const dragOver = (event: DragEvent) => {
    event.preventDefault();
    setOver(true);
  };
  return (
    <div
      className={cx('x-drop', over && 'x-drop--over')}
      onDragOver={dragOver}
      onDragLeave={() => setOver(false)}
      onDrop={drop}
    >
      <Upload className="x-icon x-drop-icon" aria-hidden="true" />
      <p className="x-drop-title">{props.title}</p>
      <p className="x-drop-hint">{props.hint}</p>
      <Button onClick={() => input.current?.click()}>{props.action}</Button>
      <input
        ref={input}
        type="file"
        multiple={true}
        hidden={true}
        accept={props.accept}
        onChange={(event) => props.onFiles([...(event.target.files ?? [])])}
      />
    </div>
  );
}
