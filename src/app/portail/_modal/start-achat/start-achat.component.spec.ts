import { ComponentFixture, TestBed } from '@angular/core/testing';

import { StartAchatComponent } from './start-achat.component';

describe('StartAchatComponent', () => {
  let component: StartAchatComponent;
  let fixture: ComponentFixture<StartAchatComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StartAchatComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(StartAchatComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
