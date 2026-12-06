# Format check

This page shows every building block a lesson can use, so you can see how each one renders before any lesson exists. It uses a mass on a spring as neutral example material. Delete this page, `docs/widgets/example-spring.html`, `docs/media/format-check.*` and `guide-code/example/` before publishing.

## Code listing from a real file

Listings are included from `guide-code/`, never pasted, so the page always shows code that compiles. A range of lines can be included and highlighted:

```cpp title="Attempt 1: position first" linenums="19" hl_lines="2 3"
--8<-- "guide-code/example/spring_attempts.cpp:19:21"
```

## Two attempts side by side

=== "Attempt 1"

    ```cpp linenums="19"
    --8<-- "guide-code/example/spring_attempts.cpp:19:21"
    ```

=== "Attempt 2"

    ```cpp linenums="25"
    --8<-- "guide-code/example/spring_attempts.cpp:25:26"
    ```

## Output of an attempt program

Numbers printed by the program, copied as they came out:

```text title="example_spring_attempts 1 (last lines)"
t,x,v,E
5.000000,-1.41968205,2.38389936,22.9964592
5.500000,1.34995183,3.67961961,24.9934996
6.000000,-0.192174354,-7.32047205,27.1639653
```

## Short equation next to the code

The spring pulls the block back with acceleration \(a = -\frac{k}{m}x\), which is line 19. Energy is

\[
E = \tfrac12 k x^2 + \tfrac12 m v^2 .
\]

## Interactive widget

<figure class="guide-figure" markdown>
<iframe class="guide-widget" src="widgets/example-spring.html" title="Mass on a spring, two attempts" loading="lazy"></iframe>
<figcaption>Run attempt 1, then switch to attempt 2: the first run stays as a dashed line. With attempt 1 the energy climbs every swing; with attempt 2 it stays near its starting value.</figcaption>
</figure>

## Recorded video from the demo

<figure class="guide-figure" markdown>
<video class="guide-video" autoplay loop muted playsinline controls>
  <source src="media/format-check.webm" type="video/webm">
  <source src="media/format-check.mp4" type="video/mp4">
</video>
<figcaption>Placeholder test pattern. A real caption states what to notice in the recording.</figcaption>
</figure>

## Call-out boxes

!!! question "Try it yourself"
    Pause here and make the change before reading on. The target output is shown above.

??? info "Why this works (optional derivation)"
    Collapsed boxes hold derivations that confirm a result. The reason itself always stays in the main text.

!!! warning "This is the bug I actually had"
    Marks a mistake taken from the engine's real history, as opposed to a reconstructed attempt.

Press ++space++ in a widget to play or pause.
