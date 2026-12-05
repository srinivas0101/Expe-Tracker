import { type ReactNode, type SelectHTMLAttributes } from 'react';
import { ChevronDown } from 'lucide-react';

export const fieldLabelCls = 'block text-[11px] font-bold text-slate-500 tracking-wide mb-1.5';

export const fieldBoxCls =
  'group w-full h-11 px-3.5 rounded-xl bg-white border-[1.5px] border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] focus-within:border-indigo-600 focus-within:ring-4 focus-within:ring-indigo-600/10 flex items-center gap-2.5 transition-all';

export const fieldInputCls =
  'flex-1 w-full bg-transparent text-sm font-semibold text-slate-900 placeholder:text-slate-400 placeholder:font-medium outline-none min-w-0';

export function FieldGroup({
  label,
  icon,
  rightSlot,
  children,
}: {
  label?: string;
  icon?: ReactNode;
  rightSlot?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div>
      {label && <label className={fieldLabelCls}>{label}</label>}
      <div className={fieldBoxCls}>
        {icon && (
          <span className="text-slate-400 group-focus-within:text-indigo-600 transition-colors shrink-0">
            {icon}
          </span>
        )}
        {children}
        {rightSlot}
      </div>
    </div>
  );
}

interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  icon?: ReactNode;
}

export function SelectField({ label, icon, children, className = '', ...props }: SelectFieldProps) {
  return (
    <div>
      {label && <label className={fieldLabelCls}>{label}</label>}
      <div className={`${fieldBoxCls} relative`}>
        {icon && (
          <span className="text-slate-400 group-focus-within:text-indigo-600 transition-colors shrink-0">
            {icon}
          </span>
        )}
        <select
          {...props}
          className={`flex-1 w-full bg-transparent text-sm font-semibold text-slate-900 outline-none appearance-none pr-6 cursor-pointer min-w-0 ${className}`}
        >
          {children}
        </select>
        <ChevronDown
          size={16}
          className="text-slate-400 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
        />
      </div>
    </div>
  );
}
