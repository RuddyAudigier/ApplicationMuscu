import { useId } from 'react';
import styles from './Switch.module.css';

export interface SwitchProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

/** Interrupteur accessible (`role="switch"`) avec son libellé à gauche. */
export function Switch({ label, checked, onChange }: SwitchProps) {
  const labelId = useId();
  return (
    <div className={styles.row}>
      <span className={styles.label} id={labelId}>{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={labelId}
        className={styles.switch}
        onClick={() => { onChange(!checked); }}
      >
        <span className={styles.knob} aria-hidden="true" />
      </button>
    </div>
  );
}
