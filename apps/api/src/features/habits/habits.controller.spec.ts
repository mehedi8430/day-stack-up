import type { AuthenticatedUser } from '../../auth/auth.types.js';
import type { HabitsService } from './habits.service.js';
import { HabitsController } from './habits.controller.js';

const user: AuthenticatedUser = { id: 'user-1', email: 'user@example.com' };
const habitInput = {
  name: 'Read',
  category: 'health',
  goal: '20 pages',
  weeklyTarget: 7,
};

function createService() {
  const mocks = {
    getInitialData: vi.fn(),
    addHabit: vi.fn(),
    updateHabit: vi.fn(),
    archiveHabit: vi.fn(),
    restoreHabit: vi.fn(),
    deleteHabit: vi.fn(),
    reorderHabits: vi.fn(),
    toggleCompletion: vi.fn(),
    setCompletion: vi.fn(),
    saveNotes: vi.fn(),
  };
  return { service: mocks as unknown as HabitsService, mocks };
}

describe('HabitsController', () => {
  it('passes the authenticated user to initial data reads', async () => {
    const { service, mocks } = createService();
    const controller = new HabitsController(service);

    await controller.getInitialData(user);

    expect(mocks.getInitialData).toHaveBeenCalledWith(user);
  });

  it('delegates habit mutations with the user and request values', async () => {
    const { service, mocks } = createService();
    const controller = new HabitsController(service);

    await controller.addHabit(user, habitInput);
    await controller.updateHabit(user, 'habit-1', habitInput);
    await controller.deleteHabit(user, 'habit-1');
    await controller.reorderHabits(user, { ids: ['habit-1'] });
    await controller.archiveHabit(user, 'habit-1');
    await controller.restoreHabit(user, 'habit-1');

    expect(mocks.addHabit).toHaveBeenCalledWith(user, habitInput);
    expect(mocks.updateHabit).toHaveBeenCalledWith(user, 'habit-1', habitInput);
    expect(mocks.deleteHabit).toHaveBeenCalledWith(user, 'habit-1');
    expect(mocks.archiveHabit).toHaveBeenCalledWith(user, 'habit-1');
    expect(mocks.restoreHabit).toHaveBeenCalledWith(user, 'habit-1');
    expect(mocks.reorderHabits).toHaveBeenCalledWith(user, ['habit-1']);
  });

  it('delegates completion and notes mutations with the user', async () => {
    const { service, mocks } = createService();
    const controller = new HabitsController(service);
    const completion = { habitId: 'habit-1', date: '2026-11-21' };

    await controller.toggleCompletion(user, completion);
    await controller.setCompletion(user, { ...completion, completed: true });
    await controller.saveNotes(user, 'habit-1', { notes: 'remember' });

    expect(mocks.toggleCompletion).toHaveBeenCalledWith(user, completion);
    expect(mocks.setCompletion).toHaveBeenCalledWith(user, {
      ...completion,
      completed: true,
    });
    expect(mocks.saveNotes).toHaveBeenCalledWith(user, 'habit-1', 'remember');
  });
});
