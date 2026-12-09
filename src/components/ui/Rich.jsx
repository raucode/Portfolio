import { Fragment } from "react";

// Content strings may mark emphasis with <b>…</b>. Only that tag is honoured;
// everything else is rendered as plain text.
export default function Rich({ text }) {
  if (!text) return null;
  return text.split(/(<b>.*?<\/b>)/g).map((part, index) => {
    const bold = /^<b>(.*)<\/b>$/.exec(part);
    return bold ? <strong key={index}>{bold[1]}</strong> : <Fragment key={index}>{part}</Fragment>;
  });
}
