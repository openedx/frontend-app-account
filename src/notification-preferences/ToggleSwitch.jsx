import React from 'react';

import PropTypes from 'prop-types';

import { Form } from '@openedx/paragon';

const ToggleSwitch = ({
  name,
  label,
  value,
  disabled,
  onChange,
  id,
  className,
}) => (
  <Form.Switch
    name={name}
    checked={value}
    disabled={disabled}
    onChange={onChange}
    data-testid={id}
    className={className}
  >
    <span className="sr-only">{label}</span>
  </Form.Switch>
);

ToggleSwitch.propTypes = {
  name: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  value: PropTypes.bool.isRequired,
  disabled: PropTypes.bool,
  onChange: PropTypes.func,
  id: PropTypes.string,
  className: PropTypes.string,
};

ToggleSwitch.defaultProps = {
  onChange: () => null,
  disabled: false,
  id: '',
  className: '',
};

export default React.memo(ToggleSwitch);
