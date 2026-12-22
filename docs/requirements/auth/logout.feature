Feature: Cierre de sesión

  Scenario: Cierre de sesión exitoso
    Given un usuario autenticado
    When pulsa el botón "Cerrar sesión"
    Then el sistema revoca su sesión actual
    And elimina las cookies de autenticación
    And redirige al usuario a la página de inicio

  Scenario: Acceso a una ruta privada después del logout
    Given un usuario que ha cerrado sesión
    When intenta acceder a una ruta privada
    Then el sistema deniega el acceso
    And solicita autenticación

  Scenario: Cierre de una sesión persistente
    Given un usuario que seleccionó "Mantener mi sesión iniciada"
    When cierra sesión voluntariamente
    Then el sistema elimina la sesión persistente
    And no restaura la sesión al abrir nuevamente el navegador

  Scenario: Cierre de sesión del administrador
    Given un administrador autenticado
    When cierra sesión
    Then el sistema revoca su sesión administrativa
    And exige una nueva autenticación y verificación MFA
    And registra el evento de seguridad