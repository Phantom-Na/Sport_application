import { useHashRoute } from '../app/router'
import { WorkoutModule } from './WorkoutModule'

/** Le module des séances piloté par l'adresse, comme dans l'appli. */
export function Routed() {
  const { path, params } = useHashRoute()
  return <WorkoutModule path={path} params={params} />
}
