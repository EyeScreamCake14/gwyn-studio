declare module '*generated/story.json' {
  const story: {
    title: string;
    duration?: number;
    captions: boolean;
    showTitle?: boolean;
    scenes: Array<{
      at: number;
      shot: string;
      line: string;
      captionIn?: number;
      captionOut?: number;
      cue?: number;
    }>;
  };
  export default story;
}
