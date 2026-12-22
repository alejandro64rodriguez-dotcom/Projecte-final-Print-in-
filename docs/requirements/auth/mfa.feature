Feature: Autenticación multifactor (MFA)

  Scenario: Configuración de MFA
    Given un usuario autenticado
    When activa la autenticación multifactor
    Then el sistema genera un código QR para configurar TOTP
    And solicita un código válido para confirmar la configuración

  Scenario: Verificación exitosa
    Given un usuario con MFA configurado
    When introduce un código temporal válido
    Then el sistema completa la autenticación

  Scenario: Código incorrecto
    Given un usuario pendiente de verificación MFA
    When introduce un código incorrecto
    Then el sistema deniega el acceso
    And registra el intento fallido

  Scenario: Código caducado
    Given un usuario pendiente de verificación MFA
    When introduce un código temporal caducado
    Then el sistema rechaza la verificación

  Scenario: MFA obligatorio para administradores
    Given un administrador sin MFA configurado
    When intenta acceder al panel administrativo
    Then el sistema deniega el acceso
    And solicita configurar MFA

  Scenario: MFA opcional para clientes
    Given un usuario con rol "user"
    When decide activar MFA
    Then el sistema permite configurar el segundo factor

  Scenario: Desactivación de MFA por un cliente
    Given un cliente con MFA configurado
    When solicita desactivarlo y verifica su identidad
    Then el sistema desactiva MFA
    And registra el evento de seguridad

  Scenario: Desactivación de MFA por un administrador
    Given un administrador con MFA configurado
    When intenta desactivar su último factor MFA
    Then el sistema rechaza la operación

  Scenario: Intentos excesivos de verificación
    Given un usuario que ha alcanzado el límite de intentos MFA
    When introduce otro código
    Then el sistema limita temporalmente las solicitudes

  Scenario: Intento de eludir MFA
    Given un administrador sin verificación MFA completada
    When realiza una petición directa a la API administrativa
    Then el backend deniega el acceso
    And registra el evento de seguridad