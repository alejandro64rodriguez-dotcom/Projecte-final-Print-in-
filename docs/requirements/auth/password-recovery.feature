Feature: Recuperación de contraseña

  Scenario: Solicitud de recuperación válida
    Given un usuario con una cuenta registrada
    When solicita recuperar su contraseña
    Then el sistema envía un enlace temporal a su correo electrónico

  Scenario: Correo electrónico no registrado
    Given un visitante con un correo no registrado
    When solicita recuperar su contraseña
    Then el sistema muestra el mismo mensaje que para una cuenta registrada

  Scenario: Restablecimiento exitoso
    Given un usuario con un enlace de recuperación válido
    When introduce y confirma una nueva contraseña válida
    Then el sistema actualiza su contraseña
    And revoca las sesiones anteriores
    And elimina el bloqueo por intentos fallidos
    And envía un correo notificando el cambio
    And solicita iniciar sesión nuevamente

  Scenario: Enlace caducado
    Given un enlace de recuperación emitido hace más de 15 minutos
    When el usuario intenta utilizarlo
    Then el sistema rechaza el enlace
    And permite solicitar uno nuevo

  Scenario: Enlace utilizado previamente
    Given un enlace de recuperación ya utilizado
    When el usuario intenta reutilizarlo
    Then el sistema rechaza la solicitud

  Scenario: Nueva contraseña inválida
    Given un usuario con un enlace de recuperación válido
    When introduce una contraseña que incumple los requisitos de seguridad
    Then el sistema muestra un error de validación
    And no modifica la contraseña actual

  Scenario: Contraseñas diferentes
    Given un usuario en el formulario de recuperación
    When la nueva contraseña y su confirmación no coinciden
    Then el sistema rechaza el cambio

  Scenario: Límite de solicitudes de recuperación
    Given un usuario que ha solicitado tres recuperaciones en la última hora
    When solicita una cuarta recuperación
    Then el sistema limita temporalmente las solicitudes
    And no envía otro correo

  Scenario: Visibilidad de contraseña
    Given un usuario en el formulario de recuperación
    When pulsa el botón de mostrar contraseña
    Then puede visualizar la contraseña
    And puede volver a ocultarla