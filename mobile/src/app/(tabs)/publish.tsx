import { Redirect } from 'expo-router';
// Legacy links open a fresh composer; normal + presses show the source menu.
export default function Publish() { return <Redirect href="/compose-post" />; }
