import React, { useCallback } from 'react';

import PropTypes from 'prop-types';
import classNames from 'classnames';

import { NavItem } from '@openedx/paragon';
import { useIntl } from '@openedx/frontend-base';

import messages from '@src/notification-preferences/messages';
import { useIsOnMobile } from '@src/hooks';
import ToggleSwitch from '@src/notification-preferences/ToggleSwitch';
import EmailCadences from '@src/notification-preferences/EmailCadences';
import {
  useAppNonEditableChannels,
  useAppPreferences,
  useIsUpdatingPreferences,
  useShowEmailPreferences,
  useUpdatePreferenceToggle,
} from '@src/notification-preferences/data/hooks';
import { notificationChannels, shouldHideAppPreferences } from '@src/notification-preferences/data/utils';
import { EMAIL, EMAIL_CADENCE } from '@src/notification-preferences/data/constants';

const NotificationPreferenceColumn = ({ appId, channel, appPreference }) => {
  const intl = useIntl();
  const appPreferences = useAppPreferences(appId);
  const isUpdating = useIsUpdatingPreferences();
  const nonEditable = useAppNonEditableChannels(appId);
  const { mutate: updatePreferenceToggle } = useUpdatePreferenceToggle();
  const mobileView = useIsOnMobile();
  const showEmailPreferences = useShowEmailPreferences();
  const NOTIFICATION_CHANNELS = Object.values(notificationChannels(showEmailPreferences));
  const hideAppPreferences = shouldHideAppPreferences(appPreferences, appId) || false;

  const getValue = useCallback((notificationChannel, cadenceValue, checked) => {
    if (notificationChannel === EMAIL_CADENCE) {
      return cadenceValue;
    }
    return checked;
  }, []);

  const getEmailCadence = useCallback((notificationChannel, cadenceValue, emailCadence) => {
    if (notificationChannel === EMAIL_CADENCE) {
      return cadenceValue;
    }

    return emailCadence;
  }, []);

  const onToggle = useCallback((event, notificationType) => {
    const { name: notificationChannel, checked, value: cadenceValue } = event.currentTarget;
    const appNotificationPreference = appPreferences.find(preference => preference.id === notificationType);

    const value = getValue(notificationChannel, cadenceValue, checked);
    const emailCadence = getEmailCadence(
      notificationChannel,
      cadenceValue,
      appNotificationPreference.emailCadence,
    );

    updatePreferenceToggle({
      notificationApp: appId,
      notificationType,
      notificationChannel,
      value,
      emailCadence,
    });
  }, [appPreferences, getValue, getEmailCadence, updatePreferenceToggle, appId]);

  const renderPreference = (preference) => (
    <div
      key={`${preference.id}-${channel}`}
      id={`${preference.id}-${channel}`}
      className={classNames(
        'd-flex align-items-center justify-content-center mb-2 h-4.5 column-padding',
        {
          'pl-0': channel === 'web' && mobileView,
        },
      )}
    >
      <ToggleSwitch
        name={channel}
        label={intl.formatMessage(messages.toggleLabel, {
          type: intl.formatMessage(messages.notificationTitle, { text: preference.id }),
          channel: intl.formatMessage(messages.notificationChannel, { text: channel }),
        })}
        value={preference[channel]}
        onChange={(event) => onToggle(event, preference.id)}
        disabled={isUpdating || nonEditable[preference.id]?.includes(channel)}
        id={`toggle-${preference.id}-${channel}`}
        className="my-1"
      />
      {channel === EMAIL && (
      <EmailCadences
        email={preference.email}
        onToggle={onToggle}
        emailCadence={preference.emailCadence}
        notificationType={preference.id}
        disabled={nonEditable[preference.id]?.includes(channel)}
      />
      )}
    </div>
  );

  return (
    <div className={classNames('d-flex flex-column border-right channel-column')}>
      {!hideAppPreferences && mobileView && (
      <NavItem
        id={channel}
        key={channel}
        role="button"
        className={classNames('mb-3 header-label column-padding', {
          'pr-0': channel === NOTIFICATION_CHANNELS[NOTIFICATION_CHANNELS.length - 1],
          'pl-0': channel === 'web',
        })}
      >
        {intl.formatMessage(messages.notificationChannel, { text: channel })}
      </NavItem>
      )}
      {appPreference
        ? renderPreference(appPreference)
        : appPreferences.map((preference) => (renderPreference(preference)))}
    </div>
  );
};

NotificationPreferenceColumn.propTypes = {
  appId: PropTypes.string.isRequired,
  channel: PropTypes.string.isRequired,
  appPreference: PropTypes.shape({
    id: PropTypes.string,
    emailCadence: PropTypes.string,
    appId: PropTypes.string,
    info: PropTypes.string,
    email: PropTypes.bool,
    push: PropTypes.bool,
    web: PropTypes.bool,
  }),
};

NotificationPreferenceColumn.defaultProps = {
  appPreference: null,
};

export default React.memo(NotificationPreferenceColumn);
