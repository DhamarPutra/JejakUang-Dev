import { idr } from "../utils/format";
import { useMoneyVisibility } from "./moneyVisibility";

export default function Money({ value, className = "" }: { value: number; className?: string }) {
  const { show } = useMoneyVisibility();
  const masked = "********";

  return (
    <div className={`amount ${className}`}>
      {show ? (
        idr.format(value)
      ) : (
        <span className="hidden-amount">{masked}</span>
      )}
    </div>
  );
}
