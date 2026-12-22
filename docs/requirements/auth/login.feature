Feature: Inicio de sesión

  Scenario: Inicio de sesión exitoso
    Given un usuario registrado con correo verificado
    When introduce sus credenciales correctamente
    Then el sistema inicia su sesión
    And permite acceder a sus funcionalidades privadas

  Scenario: Credenciales incorrectas
    Given un visitante en el formulario de login
    When introduce credenciales incorrectas
    Then el sistema muestra un error genérico
    And registra el intento fallido

  Scenario: Campos obligatorios vacíos
    Given un visitante en el formulario de login
    When intenta acceder sin completar los campos obligatorios
    Then el sistema muestra los errores de validación

  Scenario: Cuenta bloqueada temporalmente
    Given un usuario con la cuenta bloqueada
    When intenta iniciar sesión
    Then el sistema deniega el acceso

  Scenario: Mantener sesión iniciada
    Given un usuario con credenciales válidas
    When selecciona la opción "Mantener mi sesión iniciada"
    And completa la autenticación
    Then la sesión persiste al cerrar el navegador

  Scenario: Inicio de sesión como administrador
    Given un administrador con credenciales válidas
    When introduce su email y contraseña
    Then el sistema solicita la verificación MFA
    And restringe el acceso administrativo hasta completarla

  Scenario: Visibilidad de contraseña
    Given un visitante en el formulario de login
    When pulsa el botón de mostrar contraseña
    Then puede visualizar la contraseña introducida
    And puede volver a ocultarla