# typed: true

require "test_helper"

class HealthTest < ActionDispatch::IntegrationTest
  test "the application reports that it is up" do
    get "/up"

    assert_response :ok
  end
end
