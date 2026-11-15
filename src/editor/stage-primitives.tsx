import { Fragment, useEffect, useRef, type ReactNode } from "react";
import { Check, Clapperboard, MessageSquare } from "lucide-react";
import {
  revealStyledNode,
  type StyledNode,
} from "../core/text/styled-text";
import type {
  StageAnimationCard,
  StageDialogueCard,
  StageRectangle,
} from "./stage-state";

function stageSize(unit: StageDialogueCard["unit"], value: number): string {
  return unit === "span"
    ? `calc(var(--stage-span) * ${value})`
    : `${value}px`;
}

function styledNode(node: StyledNode): ReactNode {
  if (node.type === "text") {
    return node.content;
  }
  const color = node.props?.color;
  return (
    <span style={color === undefined ? undefined : { color }}>
      {node.children.map((child, index) => (
        <Fragment key={index}>{styledNode(child)}</Fragment>
      ))}
    </span>
  );
}

export function DialogueStage({ card }: { readonly card: StageDialogueCard }) {
  const revealed = revealStyledNode(card.document, card.revealed);
  return (
    <div
      className="stage-dialogue"
      style={{
        left: stageSize(card.unit, card.x),
        top: stageSize(card.unit, card.y),
        width: stageSize(card.unit, card.w),
        height: stageSize(card.unit, card.h),
      }}
    >
      <span className="stage-tag">
        <MessageSquare size={12} aria-hidden="true" />
        {card.label}
      </span>
      <p className="stage-dialogue-text">{styledNode(revealed)}</p>
      {card.confirm !== null ? (
        <button type="button" className="stage-ok" onClick={card.confirm}>
          <Check size={14} aria-hidden="true" />
          OK
        </button>
      ) : null}
    </div>
  );
}

export function AnimationStage({ card }: { readonly card: StageAnimationCard }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef<HTMLDivElement | null>(null);
  const animationsRef = useRef<Animation[]>([]);

  useEffect(() => {
    const element = ref.current!;
    const keyframes: Keyframe[] = [];
    if (card.fadeInFraction > 0) {
      keyframes.push(
        { opacity: 0, offset: 0 },
        { opacity: 1, offset: card.fadeInFraction },
      );
    }
    if (card.fadeOutFraction > 0) {
      keyframes.push(
        { opacity: 1, offset: 1 - card.fadeOutFraction },
        { opacity: 0, offset: 1 },
      );
    }
    const options: KeyframeAnimationOptions = { duration: card.durationMs, fill: "both" };
    const animations = [progressRef.current!.animate([
      { transform: "scaleX(0)" },
      { transform: "scaleX(1)" },
    ], options)];
    if (keyframes.length > 0) {
      animations.push(element.animate(keyframes, options));
    }
    for (const animation of animations) animation.pause();
    animationsRef.current = animations;
    return () => {
      for (const animation of animations) animation.cancel();
    };
  }, [card.durationMs, card.fadeInFraction, card.fadeOutFraction]);

  useEffect(() => {
    for (const animation of animationsRef.current) {
      animation.currentTime = card.playback.positionMs;
      if (card.playback.playing) animation.play();
      else animation.pause();
    }
  }, [card.playback]);

  return (
    <div className="stage-animation">
      <span className="stage-tag">
        <Clapperboard size={12} aria-hidden="true" />
        {card.label}
      </span>
      <div ref={ref} className="stage-animation-preview" role="img" aria-label="Animation fade preview" />
      <div className="stage-progress" role="progressbar" aria-label={card.label}>
        <div ref={progressRef} className="stage-progress-fill" />
      </div>
    </div>
  );
}

export function RectangleStage({ rectangle }: { readonly rectangle: StageRectangle }) {
  return (
    <div
      className="stage-rect"
      style={{
        left: stageSize(rectangle.unit, rectangle.x),
        top: stageSize(rectangle.unit, rectangle.y),
        width: stageSize(rectangle.unit, rectangle.w),
        height: stageSize(rectangle.unit, rectangle.h),
        background: `rgb(${rectangle.color[0]}, ${rectangle.color[1]}, ${rectangle.color[2]})`,
      }}
    />
  );
}
