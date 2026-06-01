import ReactMarkdown from "react-markdown";

type FinalAnswerProps = {
  text: string;
  streaming: boolean;
};

export function FinalAnswer(props: FinalAnswerProps): JSX.Element {
  if (props.text.length === 0 && !props.streaming) return <></>;
  return (
    <div className="prose prose-invert max-w-none text-sm sm:text-base leading-7">
      <div className="markdown">
        <ReactMarkdown>{props.text}</ReactMarkdown>
        {props.streaming && (
          <span className="text-accent pulse-soft">▋</span>
        )}
      </div>
    </div>
  );
}
