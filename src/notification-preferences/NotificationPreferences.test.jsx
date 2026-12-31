import {
  screen, waitFor, within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { IntlProvider, logError, mergeAppConfig } from '@openedx/frontend-base';

import { renderWithProviders } from '@src/tests/renderWithProviders';
import NotificationPreferences from '@src/notification-preferences/NotificationPreferences';
import { getNotificationPreferences, postPreferenceToggle } from '@src/notification-preferences/data/api';
import { appId } from '@src/constants';

jest.mock('@src/notification-preferences/data/api');
jest.mock('@openedx/frontend-base', () => ({
  ...jest.requireActual('@openedx/frontend-base'),
  logError: jest.fn(),
}));

const rawResponse = {
  status: 'success',
  show_preferences: true,
  show_email_preferences: true,
  data: {
    discussion: {
      enabled: true,
      notification_types: {
        core: {
          web: true, push: true, email: true, info: '',
        },
        new_comment: {
          web: false, push: false, email: false, info: '',
        },
      },
      non_editable: { core: ['web', 'email'] },
    },
    coursework: {
      enabled: true,
      notification_types: {
        new_assignment: {
          web: false, push: false, email: true, info: '',
        },
        new_grade: {
          web: false, push: false, email: false, info: '',
        },
      },
      non_editable: {},
    },
  },
};

const toggleResponse = ({
  app, type, channel, value,
}) => ({
  status: 'success',
  show_preferences: true,
  data: {
    updated_value: value, notification_type: type, channel, app,
  },
});

const renderPreferences = () => renderWithProviders(<NotificationPreferences />);

describe('Notification Preferences', () => {
  beforeEach(() => {
    mergeAppConfig(appId, { SHOW_PUSH_CHANNEL: '' });
    getNotificationPreferences.mockResolvedValue(rawResponse);
  });

  afterEach(() => jest.clearAllMocks());

  it('lists all notification apps', async () => {
    renderPreferences();

    expect(await screen.findByTestId('discussion-app')).toBeInTheDocument();
    expect(screen.getByTestId('coursework-app')).toBeInTheDocument();
  });

  it('renders nothing until the preferences arrive', async () => {
    getNotificationPreferences.mockReturnValue(new Promise(() => {}));
    const { container } = renderPreferences();

    expect(container).toBeEmptyDOMElement();
  });

  it('lists all notification preferences', async () => {
    renderPreferences();

    expect(await screen.findAllByTestId('notification-preference')).toHaveLength(4);
  });

  it('saves a toggle and reflects the value the API reports back', async () => {
    const user = userEvent.setup();

    let resolveToggle;
    postPreferenceToggle.mockReturnValue(new Promise((resolve) => { resolveToggle = resolve; }));
    renderPreferences();

    const toggle = await screen.findByTestId('toggle-newGrade-web');
    expect(toggle).not.toBeChecked();

    await user.click(toggle);

    await waitFor(() => (
      expect(postPreferenceToggle).toHaveBeenCalledWith('coursework', 'newGrade', 'web', true, 'Daily')
    ));
    // Every toggle waits for the server, so a learner cannot queue conflicting changes.
    await waitFor(() => expect(toggle).toBeDisabled());
    expect(screen.getByTestId('toggle-newComment-web')).toBeDisabled();
    expect(toggle).not.toBeChecked();

    resolveToggle(toggleResponse({
      app: 'coursework', type: 'new_grade', channel: 'web', value: true,
    }));

    await waitFor(() => expect(toggle).toBeChecked());
    expect(toggle).not.toBeDisabled();
    expect(screen.getByTestId('toggle-newComment-web')).not.toBeDisabled();
  });

  it('also asserts the email cadence when email is turned on', async () => {
    const user = userEvent.setup();

    postPreferenceToggle
      .mockResolvedValueOnce(toggleResponse({
        app: 'coursework', type: 'new_grade', channel: 'email', value: true,
      }))
      .mockResolvedValueOnce(toggleResponse({
        app: 'coursework', type: 'new_grade', channel: 'email_cadence', value: 'Daily',
      }));
    renderPreferences();

    await user.click(await screen.findByTestId('toggle-newGrade-email'));

    await waitFor(() => expect(postPreferenceToggle).toHaveBeenCalledTimes(2));
    expect(postPreferenceToggle).toHaveBeenNthCalledWith(1, 'coursework', 'newGrade', 'email', true, 'Daily');
    expect(postPreferenceToggle).toHaveBeenNthCalledWith(2, 'coursework', 'newGrade', 'email_cadence', undefined, 'Daily');
    await waitFor(() => expect(screen.getByTestId('toggle-newGrade-email')).toBeChecked());
  });

  it.each([
    ['Immediately', 'Immediatamente'],
    ['Daily', 'Quotidianamente'],
    ['Weekly', 'Settimanalmente'],
  ])('saves the canonical %s cadence when its label is translated', async (cadence, label) => {
    const user = userEvent.setup();
    postPreferenceToggle.mockResolvedValue(toggleResponse({
      app: 'coursework', type: 'new_assignment', channel: 'email_cadence', value: cadence,
    }));
    renderWithProviders(
      <IntlProvider
        locale="it"
        messages={{
          'notification.preference.emailCadence': '{text, select, Daily {Quotidianamente} Weekly {Settimanalmente} Immediately {Immediatamente} other {{text}}}',
        }}
      >
        <NotificationPreferences />
      </IntlProvider>,
    );

    const toggle = await screen.findByTestId('toggle-newAssignment-email');
    const cadenceButton = within(toggle.closest('#newAssignment-email')).getByTestId('email-cadence-button');
    await user.click(cadenceButton);
    const option = screen.getByTestId(`email-cadence-${cadence}`);
    expect(option).toHaveTextContent(label);
    await user.click(option);

    await waitFor(() => expect(postPreferenceToggle).toHaveBeenCalledWith(
      'coursework', 'newAssignment', 'email_cadence', undefined, cadence,
    ));
    await waitFor(() => expect(cadenceButton).not.toBeDisabled());
    expect(cadenceButton).toHaveTextContent(label);
  });

  it('keeps the current value and logs the error when saving fails', async () => {
    const user = userEvent.setup();

    const error = new Error('nope');
    postPreferenceToggle.mockRejectedValue(error);
    renderPreferences();

    const toggle = await screen.findByTestId('toggle-newGrade-web');
    await user.click(toggle);

    await waitFor(() => expect(logError).toHaveBeenCalledWith(error));
    expect(toggle).not.toBeChecked();
    expect(toggle).not.toBeDisabled();
    expect(screen.getByTestId('coursework-app')).toBeInTheDocument();
  });

  describe.each([
    ['desktop', 1200],
    ['mobile', 400],
  ])('accessible names on %s', (_, width) => {
    const originalWidth = window.innerWidth;

    beforeEach(() => {
      window.innerWidth = width;
      mergeAppConfig(appId, { SHOW_PUSH_CHANNEL: 'true' });
      getNotificationPreferences.mockResolvedValue({
        ...rawResponse,
        data: {
          discussion: {
            enabled: true,
            notification_types: {
              grouped_notification: {
                web: true, push: true, email: true, email_cadence: 'Weekly', info: '',
              },
              new_question_post: {
                web: false, push: false, email: false, email_cadence: 'Daily', info: '',
              },
            },
            non_editable: {},
          },
        },
      });
    });

    afterEach(() => { window.innerWidth = originalWidth; });

    it('names each switch after its notification type and channel', async () => {
      renderPreferences();

      expect(await screen.findAllByRole('switch')).toHaveLength(6);
      [
        ['Activity notifications: Web', 'toggle-groupedNotification-web'],
        ['Activity notifications: Push', 'toggle-groupedNotification-push'],
        ['Activity notifications: Email', 'toggle-groupedNotification-email'],
        ['New question posts: Web', 'toggle-newQuestionPost-web'],
        ['New question posts: Push', 'toggle-newQuestionPost-push'],
        ['New question posts: Email', 'toggle-newQuestionPost-email'],
      ].forEach(([name, testId]) => {
        expect(screen.getByRole('switch', { name })).toBe(screen.getByTestId(testId));
      });
    });

    it('names each email frequency button after its notification type', async () => {
      renderPreferences();

      expect(await screen.findByRole('button', { name: 'Email frequency for Activity notifications: Weekly' })).toBeEnabled();
      expect(screen.getByRole('button', { name: 'Email frequency for New question posts: Daily' })).toBeDisabled();
    });
  });

  it('disables non-editable channels', async () => {
    renderPreferences();

    expect(await screen.findByTestId('toggle-core-web')).toBeDisabled();
    const coreEmail = screen.getByTestId('toggle-core-email');
    expect(coreEmail).toBeDisabled();
    expect(within(coreEmail.closest('#core-email')).getByTestId('email-cadence-button')).toBeDisabled();
    expect(screen.getByTestId('toggle-newGrade-web')).not.toBeDisabled();
    const newAssignmentEmail = screen.getByTestId('toggle-newAssignment-email');
    expect(within(newAssignmentEmail.closest('#newAssignment-email')).getByTestId('email-cadence-button')).not.toBeDisabled();
  });

  it('does not render the push channel when SHOW_PUSH_CHANNEL is off', async () => {
    renderPreferences();

    await screen.findByTestId('toggle-core-web');
    expect(screen.queryByTestId('toggle-core-push')).not.toBeInTheDocument();
  });

  it('renders the push channel when SHOW_PUSH_CHANNEL is on', async () => {
    mergeAppConfig(appId, { SHOW_PUSH_CHANNEL: 'true' });
    renderPreferences();

    expect(await screen.findByTestId('toggle-core-push')).toBeInTheDocument();
  });

  it('does not render the email channel when show_email_preferences is false', async () => {
    getNotificationPreferences.mockResolvedValue({ ...rawResponse, show_email_preferences: false });
    renderPreferences();

    await screen.findByTestId('toggle-core-web');
    expect(screen.queryByTestId('toggle-core-email')).not.toBeInTheDocument();
  });

  it('renders the email channel when show_email_preferences is true', async () => {
    renderPreferences();

    expect(await screen.findByTestId('toggle-core-email')).toBeInTheDocument();
  });
});
