/** A circle with the first letter of the name. */
export default function Avatar({ name }: { name: string }) {
  return <span className="avatar">{name.charAt(0).toUpperCase()}</span>
}
