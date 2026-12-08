import './ProjectCode.css'

type Props = { code: string }

/** The short code of a project or a task, such as WEB or WEB-12. */
export default function ProjectCode({ code }: Props) {
  return <span className="project-code mono">{code}</span>
}
