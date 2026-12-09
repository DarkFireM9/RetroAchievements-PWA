import { badgeUrl } from "../lib/format.ts";
import { tn } from "../i18n/index.ts";

type Props = {
  badgeName: string;
  title: string;
  description: string;
  points: number;
  locked?: boolean;
  hardcore?: boolean;
  meta?: React.ReactNode;
  as?: "li" | "div";
};

export function AchievementRow({ badgeName, title, description, points, locked, hardcore, meta, as: Tag = "li" }: Props) {
  return (
    <Tag className={`ach${locked ? " locked" : ""}`}>
      <img
        className="ach-badge"
        src={badgeUrl(badgeName, locked)}
        alt=""
        width={56}
        height={56}
        loading="lazy"
        decoding="async"
      />
      <div>
        <p className="ach-title">
          {title}
          {hardcore && <span className="tag">HC</span>}
        </p>
        <p className="ach-desc">{description}</p>
        {meta && <p className="ach-meta">{meta}</p>}
      </div>
      <span className="ach-points" aria-label={tn("common.points", points)}>
        {points}
      </span>
    </Tag>
  );
}
