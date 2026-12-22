Rails.application.routes.draw do
  # Define your application routes per the DSL in https://guides.rubyonrails.org/routing.html

  # Reveal health status on /up that returns 200 if the app boots with no exceptions, otherwise 500.
  # Can be used by load balancers and uptime monitors to verify that the app is live.
  get "up" => "rails/health#show", as: :rails_health_check

  if Rails.env.development? && (identity = ENV["TRAINIQ_DEV_IDENTITY"])
    get "/__trainiq_dev", as: nil, to: ->(_env) {
      [ 204, { "cache-control" => "no-store", "x-trainiq-dev-identity" => identity }, [] ]
    }
  end

  if Rails.env.development? || Rails.env.test?
    scope "athletes/:athlete_id/training_philosophy" do
      get "/", to: "training_philosophies#show"
      put "/", to: "training_philosophies#update"
    end
  end

  # Defines the root path route ("/")
  # root "posts#index"
end
