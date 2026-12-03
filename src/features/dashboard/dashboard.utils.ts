import type {
  DashboardPreferencesDto,
  DashboardViewSnapshotDto,
} from '../../services/api/dto';
import { defaultDashboardCards } from './dashboard.constants';

export const cloneDashboardSnapshot = (snapshot: DashboardViewSnapshotDto): DashboardViewSnapshotDto => ({
  filters: { ebs: [...snapshot.filters.ebs] },
  cards: [...snapshot.cards],
});

export const createDefaultDashboardSnapshot = (
  profileUnit: string | null | undefined,
  preferences?: DashboardPreferencesDto,
): DashboardViewSnapshotDto => {
  const defaultView = preferences?.views.find((view) => view.id === preferences.defaultViewId);
  if (defaultView) return cloneDashboardSnapshot(defaultView.snapshot);

  return {
    filters: { ebs: profileUnit?.trim() ? [profileUnit.trim()] : [] },
    cards: [...defaultDashboardCards],
  };
};
