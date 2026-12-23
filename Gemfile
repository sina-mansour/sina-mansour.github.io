source "https://rubygems.org"

# Use a modern local Jekyll version
gem "jekyll", "~> 4.3.3"

# Part of Ruby's standard library up to Ruby 3.3; separate gems from Ruby 3.4
gem "base64"
gem "bigdecimal"
gem "csv"
# Leaves the standard library in Ruby 4.0; listed to silence the notice
gem "logger"

# The Sass compiler and its protobuf library. google-protobuf 3.x has no
# prebuilt build for Ruby 3.4, so 4.x is required. sass-embedded is held at
# the oldest series that accepts it, so the theme's old Sass compiles as
# before; lift this pin when the styles are rewritten.
gem "sass-embedded", "~> 1.72.0"
gem "google-protobuf", "~> 4.0"

group :jekyll_plugins do
  gem "jekyll-feed"
  gem "jekyll-sitemap"
  gem "jekyll-redirect-from"
  # gem "hawkins"
end

gem "wdm", "~> 0.1.0" if Gem.win_platform?
