import { useId } from 'react';
import styles from './Switch.module.css';

export interface SwitchProps {
  label: string;
  /** Explication sous le libellé. */
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

/** Interrupteur accessible (`role="switch"`) avec son libellé à gauche. */
export function Switch({ label, hint, checked, onChange, disabled }: SwitchProps) {
  const labelId = useId();
  return (
    <div className={styles.row}>
      <span className={styles.texts}>
        <span className={styles.label} id={labelId}>{label}</span>
        {hint && <span className={styles.hint} id={`${labelId}-hint`}>{hint}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={labelId}
        aria-describedby={hint ? `${labelId}-hint` : undefined}
        disabled={disabled}
        className={styles.switch}
        onClick={() => { onChange(!checked); }}
      >
        <span className={styles.knob} aria-hidden="true" />
      </button>
    </div>
  );
}
