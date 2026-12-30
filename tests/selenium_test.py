"""Only the disposable local fixture. No login, external origin or real user profile."""
import os
from selenium import webdriver
from selenium.webdriver.common.by import By

with webdriver.Remote(command_executor=os.environ['U_TEST_URL'], options=webdriver.ChromeOptions()) as driver:
    driver.get(os.environ['U_TEST_ORIGIN'])
    assert driver.title == "Test page"
    assert driver.find_element(By.CSS_SELECTOR, "h1").text == "Local form"
    field = driver.find_element(By.ID, "product")
    field.clear()
    field.send_keys("Selenium test")
    driver.find_element(By.XPATH, "//button").click()
    assert driver.find_element(By.ID, "result").text == "Selenium test"
    assert len(driver.find_elements(By.TAG_NAME, "button")) == 1
    assert "Selenium test" in driver.page_source
    assert driver.get_screenshot_as_png().startswith(b"\x89PNG")

