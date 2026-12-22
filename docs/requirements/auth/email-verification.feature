Feature: Verificación de correo electrónico

  Scenario: Verificación exitosa
    Given un usuario registrado con correo sin verificar
    When pulsa un enlace de confirmación válido
    Then el sistema verifica su correo electrónico
    And habilita el acceso a su cuenta

  Scenario: Enlace caducado
    Given un usuario con un enlace de confirmación caducado
    When intenta verificar su correo
    Then el sistema rechaza la verificación
    And permite solicitar un nuevo enlace

  Scenario: Enlace utilizado previamente
    Given un enlace de confirmación ya utilizado
    When el usuario intenta utilizarlo nuevamente
    Then el sistema rechaza su reutilización

  Scenario: Acceso sin correo verificado
    Given un usuario con correo sin verificar
    When intenta iniciar sesión
    Then el sistema deniega el acceso
    And informa de la necesidad de verificar su correo

  Scenario: Reenvío del correo de confirmación
    Given un usuario con correo sin verificar
    When solicita un nuevo correo de confirmación
    Then el sistema envía un nuevo enlace válido

  Scenario: Solicitudes excesivas de reenvío
    Given un usuario que ha alcanzado el límite de solicitudes
    When solicita otro correo de confirmación
    Then el sistema rechaza temporalmente la solicitud