Feature: Bloqueo temporal de cuentas

  Scenario: Intento de login fallido
    Given un usuario con una cuenta activa
    When introduce credenciales incorrectas
    Then el sistema incrementa el contador de intentos fallidos
    And registra el evento de seguridad

  Scenario: Límite de intentos alcanzado
    Given un usuario con cuatro intentos fallidos en los últimos 15 minutos
    When realiza un quinto intento fallido
    Then el sistema bloquea el acceso durante 15 minutos
    And envía un correo de seguridad con un enlace de recuperación
    And registra el bloqueo

  Scenario: Intento de acceso durante el bloqueo
    Given un usuario con la cuenta bloqueada temporalmente
    When introduce credenciales correctas
    Then el sistema deniega el acceso
    And no prolonga el bloqueo existente

  Scenario: Finalización del bloqueo temporal
    Given un usuario con la cuenta bloqueada
    When transcurren los 15 minutos de bloqueo
    Then el sistema permite intentar iniciar sesión nuevamente
    And reinicia el contador de intentos fallidos

  Scenario: Desbloqueo mediante recuperación de contraseña
    Given un usuario con la cuenta bloqueada
    When restablece correctamente su contraseña
    Then el sistema desbloquea la cuenta
    And reinicia el contador de intentos fallidos

  Scenario: Reinicio del contador mediante login exitoso
    Given un usuario con menos de cinco intentos fallidos
    When inicia sesión correctamente
    Then el sistema reinicia el contador de intentos fallidos

  Scenario: Actividad sospechosa
    Given múltiples solicitudes de autenticación sospechosas
    When el sistema detecta un patrón de abuso
    Then limita las solicitudes por IP y cuenta
    And solicita una verificación CAPTCHA

  Scenario: Protección contra la enumeración de cuentas
    Given un visitante que intenta iniciar sesión
    When introduce credenciales incorrectas
    Then la respuesta no revela si la cuenta existe

  Scenario: Intento de eludir el bloqueo
    Given una cuenta bloqueada temporalmente
    When se intenta acceder directamente a la API de autenticación
    Then no se permite eludir las restricciones de seguridad