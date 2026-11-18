import React from "react";
import { Composition } from "remotion";
import { Video, TOTAL } from "./Video";

export const Root: React.FC = () => (
  <Composition
    id="Zchan"
    component={Video}
    durationInFrames={TOTAL}
    fps={30}
    width={1920}
    height={1080}
    // captions: subtitles for muted viewing; vo: play public/vo/01.mp3 … 10.mp3, one per beat; music: the background track.
    defaultProps={{ captions: true, vo: false, ticks: true, music: true }}
  />
);
